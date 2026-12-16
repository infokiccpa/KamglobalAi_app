// Money paid before there is an invoice or bill for it, and setting it off against one later.
// The cash is one Payment on the party; each set-off moves part of it onto a document without new money.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const { Party, FinDocument, Bill, Payment, AdvanceUse } = require('../models/Finance');
const { audit } = require('../services/audit');
const { isDay } = require('../services/hr');
const fin = require('../services/finance');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const ADVANCE = { party: { $ne: null }, document: null, bill: null };

const lockedFor = async (branch, date) => fin.lockError(await fin.companyFor(await Branch.findById(branch)), date);
const openDocuments = (req) => FinDocument.find(fin.branchFilter(req, { kind: 'invoice', status: 'issued', $expr: { $gt: ['$total', { $add: ['$paid', '$credited'] }] } }))
    .select('number customer branch currency total paid credited').lean();
const openBills = (req) => Bill.find(fin.branchFilter(req, { status: 'open', $expr: { $gt: ['$total', '$paid'] } }))
    .select('billNo vendor branch currency total paid').lean();

// @route   GET /api/admin/fin/advances
const listAdvances = async (req, res) => {
    const advances = await Payment.find(fin.branchFilter(req, { ...ADVANCE, voided: false })).sort({ date: -1, createdAt: -1 }).limit(500).populate('party', 'name kind').lean();
    const [uses, documents, bills, parties] = await Promise.all([
        AdvanceUse.find({ advance: { $in: advances.map((a) => a._id) } }).sort({ date: 1 }).populate('document', 'number').populate('bill', 'billNo').lean(),
        openDocuments(req), openBills(req), Party.find().select('name kind').sort({ name: 1 }),
    ]);
    const targets = [
        ...documents.map((d) => ({ _id: d._id, party: d.customer, branch: d.branch, currency: d.currency, label: d.number, due: fin.fromMinor(d.total - d.paid - d.credited, d.currency) })),
        ...bills.map((b) => ({ _id: b._id, party: b.vendor, branch: b.branch, currency: b.currency, label: b.billNo, due: fin.fromMinor(b.total - b.paid, b.currency) })),
    ];
    res.json({
        success: true,
        parties,
        targets,
        data: advances.map((a) => ({
            _id: a._id, party: a.party, branch: a.branch, date: a.date, currency: a.currency, method: a.method, reference: a.reference,
            amount: fin.fromMinor(a.amount + a.tds, a.currency), balance: fin.fromMinor(a.amount + a.tds - (a.used || 0), a.currency),
            uses: uses.filter((u) => String(u.advance) === String(a._id))
                .map((u) => ({ _id: u._id, date: u.date, label: u.document?.number || u.bill?.billNo, amount: fin.fromMinor(u.amount, u.currency) })),
        })),
    });
};

// @route   POST /api/admin/fin/advances   { branch, party, date, amount, currency, tds, method, reference }
const createAdvance = async (req, res) => {
    const body = req.body || {};
    const branch = await fin.findBranch(req, body.branch);
    const party = oid(body.party) ? await Party.findById(body.party) : null;
    if (!branch || !party) return fail(res, 400, 'Choose the branch and who it is from or to');
    const currency = String(body.currency || branch.currency).toUpperCase();
    if (!fin.isCurrency(currency)) return fail(res, 400, 'Choose a currency');
    const amount = fin.toMinor(body.amount, currency);
    const tds = body.tds ? fin.toMinor(body.tds, currency) : 0;
    if (!isDay(body.date)) return fail(res, 400, 'Choose the date');
    if (!(amount > 0) || Number.isNaN(tds)) return fail(res, 400, 'Enter the amount');
    const locked = await lockedFor(branch._id, body.date);
    if (locked) return fail(res, 400, locked);
    const payment = await Payment.create({
        direction: party.kind === 'customer' ? 'in' : 'out', branch: branch._id, party: party._id, date: body.date, currency, amount, tds,
        method: body.method, reference: body.reference, createdBy: req.user._id,
    });
    await audit(req, 'record', 'advance', { id: payment._id, label: `${party.name}: ${currency} ${fin.fromMinor(amount, currency)}` });
    return res.status(201).json({ success: true });
};

// @route   POST /api/admin/fin/advances/:id/apply   { target, amount, date }
const applyAdvance = async (req, res) => {
    const advance = oid(req.params.id) ? await Payment.findOne(fin.branchFilter(req, { _id: req.params.id, ...ADVANCE, voided: false })) : null;
    if (!advance) return fail(res, 404, 'Not found');
    const { target: id, date } = req.body || {};
    const incoming = advance.direction === 'in';
    const Model = incoming ? FinDocument : Bill;
    const match = incoming ? { kind: 'invoice', status: 'issued', customer: advance.party } : { status: 'open', vendor: advance.party };
    const target = oid(id) ? await Model.findOne({ _id: id, branch: advance.branch, currency: advance.currency, ...match }) : null;
    if (!target) return fail(res, 400, 'Choose an open invoice or bill of the same party, branch and currency');
    const amount = fin.toMinor(req.body.amount, advance.currency);
    if (!(amount > 0) || !isDay(date)) return fail(res, 400, 'Enter the date and the amount');
    const locked = await lockedFor(advance.branch, date);
    if (locked) return fail(res, 400, locked);

    // Both sides are checked and changed in one step each, so two set-offs cannot spend the same money.
    const whole = advance.amount + advance.tds;
    const taken = await Payment.updateOne({ _id: advance._id, voided: false, $expr: { $lte: [{ $add: [{ $ifNull: ['$used', 0] }, amount] }, whole] } }, { $inc: { used: amount } });
    if (!taken.modifiedCount) return fail(res, 400, 'This is more than what is left of the advance');
    const credited = incoming ? '$credited' : 0;
    const paid = await Model.updateOne({ _id: target._id, $expr: { $lte: [{ $add: ['$paid', credited, amount] }, '$total'] } }, { $inc: { paid: amount } });
    if (!paid.modifiedCount) {
        await Payment.updateOne({ _id: advance._id }, { $inc: { used: -amount } });
        return fail(res, 400, 'This is more than what is still owed');
    }
    await AdvanceUse.create({ advance: advance._id, branch: advance.branch, currency: advance.currency, date, amount, [incoming ? 'document' : 'bill']: target._id });
    await audit(req, 'apply', 'advance', { id: advance._id, label: `${advance.currency} ${fin.fromMinor(amount, advance.currency)} to ${target.number || target.billNo}` });
    return res.status(201).json({ success: true });
};

// @route   DELETE /api/admin/fin/advances/uses/:id
const removeUse = async (req, res) => {
    const use = oid(req.params.id) ? await AdvanceUse.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!use) return fail(res, 404, 'Not found');
    const locked = await lockedFor(use.branch, use.date);
    if (locked) return fail(res, 400, locked);
    if (!(await AdvanceUse.deleteOne({ _id: use._id })).deletedCount) return fail(res, 404, 'Not found');
    await (use.document ? FinDocument : Bill).updateOne({ _id: use.document || use.bill }, { $inc: { paid: -use.amount } });
    await Payment.updateOne({ _id: use.advance }, { $inc: { used: -use.amount } });
    await audit(req, 'remove', 'advance set-off', { id: use.advance, label: `${use.currency} ${fin.fromMinor(use.amount, use.currency)}` });
    return res.json({ success: true });
};

module.exports = { listAdvances, createAdvance, applyAdvance, removeUse };
