// Bank reconciliation, budgets, the books (ledger, trial balance, P&L, balance sheet) and Indian e-invoice data.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const { FinDocument, Bill, ExpenseClaim, Payment, BankLine, Budget, Journal, BankRule } = require('../models/Finance');
const { audit } = require('../services/audit');
const { isDay, addDays } = require('../services/hr');
const fin = require('../services/finance');
const { ledger, reports, ACCOUNTS } = require('../services/ledger');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const signed = (value, currency) => {
    const n = Number(String(value ?? '').replace(/,/g, ''));
    return Number.isFinite(n) && n !== 0 ? Math.sign(n) * fin.toMinor(Math.abs(n), currency) : NaN;
};

// ---- Bank reconciliation ----
const movement = (p) => (p.direction === 'in' ? p.amount : -p.amount);
const listBank = async (req, res) => {
    const branch = await fin.findBranch(req, req.query.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const lines = await BankLine.find({ branch: branch._id }).sort({ date: -1, createdAt: -1 }).limit(1000);
    const used = lines.map((l) => l.payment).filter(Boolean);
    const payments = await Payment.find({ branch: branch._id, voided: false, _id: { $nin: used } }).sort({ date: -1 }).limit(500)
        .populate({ path: 'document', select: 'number' }).populate({ path: 'bill', select: 'billNo' });
    return res.json({
        success: true,
        data: {
            currency: branch.currency,
            lines: lines.map((l) => ({ ...l.toObject(), amount: fin.fromMinor(l.amount, l.currency) })),
            // Money recorded here that no statement line has confirmed yet.
            unmatched: payments.map((p) => ({ _id: p._id, date: p.date, amount: fin.fromMinor(movement(p), p.currency), currency: p.currency, what: p.document?.number || p.bill?.billNo || (p.party ? 'Advance' : 'Expense claim'), reference: p.reference })),
        },
    });
};
const autoMatch = async (branch) => {
    const lines = await BankLine.find({ branch, payment: null, note: '' }).sort({ date: 1 });
    const used = new Set((await BankLine.find({ branch, payment: { $ne: null } }).distinct('payment')).map(String));
    let matched = 0;
    for (const line of lines) {
        const near = await Payment.find({ branch, voided: false, currency: line.currency, date: { $gte: addDays(line.date, -5), $lte: addDays(line.date, 5) } });
        const fits = near.filter((p) => !used.has(String(p._id)) && movement(p) === line.amount);
        // Two candidates of the same amount are left for a person to choose.
        if (fits.length !== 1) continue;
        line.payment = fits[0]._id;
        used.add(String(fits[0]._id));
        await line.save();
        matched += 1;
    }
    return matched;
};
// @route   POST /api/admin/fin/bank/import   { branch, rows: [{ date, description, amount }] }   money out is negative
const importBank = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 2000) : [];
    const seen = new Map();
    const rules = await BankRule.find({ branch: branch._id }).lean();
    let added = 0;
    const bad = [];
    for (const [i, row] of rows.entries()) {
        const date = String(row?.date || '').trim();
        const amount = signed(row?.amount, branch.currency);
        if (!isDay(date) || Number.isNaN(amount)) {
            bad.push(i + 1);
            continue;
        }
        const description = String(row?.description || '').trim().slice(0, 300);
        const same = `${date}|${amount}|${description}`;
        seen.set(same, (seen.get(same) || 0) + 1);
        // Importing the same statement twice adds nothing; two equal lines in one file are both kept.
        const key = `${same}|${seen.get(same)}`;
        const hit = rules.find((r) => description.toLowerCase().includes(r.contains));
        const result = await BankLine.updateOne({ branch: branch._id, key }, { $setOnInsert: { branch: branch._id, key, date, description, amount, currency: branch.currency, note: hit?.note || '' } }, { upsert: true });
        added += result.upsertedCount;
    }
    const matched = await autoMatch(branch._id);
    await audit(req, 'import', 'bank statement', { label: `${added} line(s), ${matched} matched` });
    return res.json({ success: true, data: { added, matched, skipped: bad.length, lines: bad.slice(0, 20) } });
};
// @route   PATCH /api/admin/fin/bank/:id   { payment } | { note } | {}  (empty clears)
const matchBank = async (req, res) => {
    const line = oid(req.params.id) ? await BankLine.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!line) return fail(res, 404, 'Not found');
    const { payment, note = '' } = req.body || {};
    if (payment) {
        const found = oid(payment) ? await Payment.findOne({ _id: payment, branch: line.branch, voided: false }) : null;
        if (!found || movement(found) !== line.amount || found.currency !== line.currency) return fail(res, 400, 'The amounts do not match');
        if (await BankLine.exists({ payment: found._id, _id: { $ne: line._id } })) return fail(res, 409, 'This payment is matched to another line');
    }
    line.payment = payment || null;
    line.note = payment ? '' : String(note).slice(0, 200);
    await line.save();
    await audit(req, 'update', 'bank statement', { id: line._id, label: `${line.date} ${line.description}` });
    return res.json({ success: true });
};

// ---- Budgets ----
const listBudgets = async (req, res) => {
    const budgets = await Budget.find(fin.branchFilter(req)).sort({ from: -1, category: 1 }).limit(500).lean();
    const data = await Promise.all(budgets.map(async (b) => {
        const range = { $gte: b.from, $lte: b.to };
        const claims = await ExpenseClaim.find({ branch: b.branch, category: b.category, date: range, status: { $in: ['approved', 'paid'] } }).populate('employee', 'department').lean();
        const mine = b.department ? claims.filter((c) => c.employee?.department === b.department) : claims;
        // Vendor bills carry no department, so they count only towards budgets without one.
        const bills = b.department ? [] : await Bill.find({ branch: b.branch, category: b.category, date: range, status: 'open' }).lean();
        const spent = mine.reduce((t, c) => t + c.amount, 0) + bills.reduce((t, x) => t + x.amount, 0);
        return { ...b, amount: fin.fromMinor(b.amount, b.currency), spent: fin.fromMinor(spent, b.currency) };
    }));
    res.json({ success: true, data });
};
const saveBudget = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 400, 'Choose a branch');
    const { category, department = '', from, to } = req.body;
    const amount = fin.toMinor(req.body.amount, branch.currency);
    if (!String(category || '').trim() || !isDay(from) || !isDay(to) || to < from || Number.isNaN(amount)) return fail(res, 400, 'Give the category, the period and the amount');
    await Budget.updateOne({ branch: branch._id, category, department, from, to }, { amount, currency: branch.currency }, { upsert: true, runValidators: true });
    await audit(req, 'update', 'budget', { label: `${category} ${from} to ${to}` });
    return res.status(201).json({ success: true });
};
const removeBudget = async (req, res) => {
    const gone = oid(req.params.id) ? await Budget.findOneAndDelete(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!gone) return fail(res, 404, 'Not found');
    await audit(req, 'delete', 'budget', { id: gone._id, label: gone.category });
    return res.json({ success: true });
};

// ---- Books ----
const getBooks = async (req, res) => {
    const branch = await fin.findBranch(req, req.query.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const today = new Date().toISOString().slice(0, 10);
    const from = isDay(req.query.from) ? req.query.from : `${today.slice(0, 4)}-01-01`;
    const to = isDay(req.query.to) ? req.query.to : today;
    const { entries, unconverted } = await ledger(branch, to);
    const journals = await Journal.find({ branch: branch._id }).sort({ date: -1 }).limit(200).lean();
    return res.json({
        success: true,
        data: {
            currency: branch.currency, from, to, unconverted, accounts: ACCOUNTS,
            ...reports(entries, from, to, branch.currency),
            journals: journals.map((j) => ({ ...j, lines: j.lines.map((l) => ({ ...l, debit: fin.fromMinor(l.debit, branch.currency), credit: fin.fromMinor(l.credit, branch.currency) })) })),
        },
    });
};
// Opening balances, capital, depreciation and anything else the other screens do not record.
// @route   POST /api/admin/fin/journals   { branch, date, memo, lines: [{ account, type, debit, credit }] }
const addJournal = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 400, 'Choose a branch');
    const { date, memo } = req.body;
    if (!isDay(date) || !String(memo || '').trim()) return fail(res, 400, 'Give the date and what the entry is for');
    const company = await fin.companyFor(branch);
    const locked = fin.lockError(company, date);
    if (locked) return fail(res, 400, locked);
    const lines = (Array.isArray(req.body.lines) ? req.body.lines : []).slice(0, 30).map((l) => ({
        account: String(l?.account || '').trim().slice(0, 80), type: ACCOUNTS[l?.account] || l?.type,
        debit: l?.debit ? fin.toMinor(l.debit, branch.currency) : 0, credit: l?.credit ? fin.toMinor(l.credit, branch.currency) : 0,
    }));
    const ok = lines.length >= 2 && lines.every((l) => l.account && ['asset', 'liability', 'equity', 'income', 'expense'].includes(l.type) && !Number.isNaN(l.debit) && !Number.isNaN(l.credit) && !l.debit !== !l.credit);
    if (!ok) return fail(res, 400, 'Each line needs an account and either a debit or a credit');
    if (lines.reduce((t, l) => t + l.debit - l.credit, 0) !== 0) return fail(res, 400, 'Debits and credits must be equal');
    const journal = await Journal.create({ branch: branch._id, date, memo, lines, createdBy: req.user._id });
    await audit(req, 'create', 'journal entry', { id: journal._id, label: `${date} ${journal.memo}` });
    return res.status(201).json({ success: true });
};

// ---- E-invoice (India) ----
const dmy = (day) => day.split('-').reverse().join('/');
// The data the government e-invoice portal takes, to upload there. The portal gives back the IRN and QR code.
const einvoice = async (req, res) => {
    const doc = oid(req.params.id) ? await FinDocument.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!doc) return fail(res, 404, 'Not found');
    const branch = await Branch.findById(doc.branch);
    if (branch.country !== 'IN' || doc.kind === 'quote' || !doc.number || doc.status === 'cancelled') return fail(res, 400, 'Only an issued Indian invoice or credit note has an e-invoice');
    const { seller, buyer } = doc;
    const exporting = doc.taxType === 'export';
    const missing = [
        [seller.taxId, 'your GSTIN'], [seller.city, 'your city'], [/^\d{6}$/.test(seller.pincode), 'your 6-digit PIN code'],
        [exporting || buyer.taxId, 'the customer’s GSTIN'], [exporting || buyer.city, 'the customer’s city'], [exporting || /^\d{6}$/.test(buyer.pincode), 'the customer’s PIN code'],
        [doc.lines.every((l) => l.hsn), 'an HSN or SAC code on every line'],
    ].filter(([ok]) => !ok).map(([, what]) => what);
    if (missing.length) return fail(res, 400, `Add ${missing.join(', ')}, then cancel and raise the document again`);
    const money = (v) => fin.fromMinor(v, doc.currency);
    const state = (gstin) => gstin.slice(0, 2);
    const half = (l) => (doc.taxType === 'intra' ? money(l.tax / 2) : 0);
    const data = {
        Version: '1.1',
        TranDtls: { TaxSch: 'GST', SupTyp: exporting ? 'EXPWOP' : 'B2B', RegRev: 'N' },
        DocDtls: { Typ: doc.kind === 'credit_note' ? 'CRN' : 'INV', No: doc.number, Dt: dmy(doc.date) },
        SellerDtls: { Gstin: seller.taxId, LglNm: seller.legalName, Addr1: seller.address.slice(0, 100), Loc: seller.city, Pin: Number(seller.pincode), Stcd: state(seller.taxId) },
        BuyerDtls: exporting
            ? { Gstin: 'URP', LglNm: buyer.name, Pos: '96', Addr1: (buyer.address || buyer.country).slice(0, 100), Loc: buyer.city || buyer.country, Pin: 999999, Stcd: '96' }
            : { Gstin: buyer.taxId, LglNm: buyer.name, Pos: state(buyer.taxId), Addr1: (buyer.address || buyer.city).slice(0, 100), Loc: buyer.city, Pin: Number(buyer.pincode), Stcd: state(buyer.taxId) },
        ItemList: doc.lines.map((l, i) => ({
            SlNo: String(i + 1), PrdDesc: l.description.slice(0, 300), IsServc: l.hsn.startsWith('99') ? 'Y' : 'N', HsnCd: l.hsn, Qty: l.qty, Unit: 'OTH',
            UnitPrice: money(l.rate), TotAmt: money(l.amount), AssAmt: money(l.amount), GstRt: l.taxRate,
            IgstAmt: doc.taxType === 'inter' ? money(l.tax) : 0, CgstAmt: half(l), SgstAmt: half(l), TotItemVal: money(l.amount + l.tax),
        })),
        ValDtls: { AssVal: money(doc.subtotal), CgstVal: money(doc.cgst), SgstVal: money(doc.sgst), IgstVal: money(doc.igst), TotInvVal: money(doc.total) },
    };
    res.setHeader('Content-Disposition', `attachment; filename="einvoice-${doc.number.replace(/[^A-Za-z0-9-]+/g, '-')}.json"`);
    return res.json([data]);
};
// What the portal gave back, to print on the invoice.
// @route   PUT /api/admin/fin/documents/:id/irn   { irn, ackNo, ackDate, qr }
const saveIrn = async (req, res) => {
    const doc = oid(req.params.id) ? await FinDocument.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!doc || !doc.number) return fail(res, 404, 'Not found');
    const irn = String(req.body?.irn || '').trim();
    if (!/^[a-f0-9]{64}$/i.test(irn)) return fail(res, 400, 'The IRN is 64 letters and digits');
    doc.einvoice = { irn, ackNo: String(req.body.ackNo || '').slice(0, 40), ackDate: String(req.body.ackDate || '').slice(0, 30), qr: String(req.body.qr || '').trim().slice(0, 4000) };
    await doc.save();
    await audit(req, 'update', 'e-invoice number', { id: doc._id, label: doc.number });
    return res.json({ success: true });
};

module.exports = { listBank, importBank, matchBank, listBudgets, saveBudget, removeBudget, getBooks, addJournal, einvoice, saveIrn };
