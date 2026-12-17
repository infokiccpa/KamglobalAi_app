// Vendor bills and employee expense claims.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { Party, Bill, ExpenseClaim, Payment } = require('../models/Finance');
const { PayRun } = require('../models/Payroll');
const { audit } = require('../services/audit');
const { isDay, clock } = require('../services/hr');
const { teamIds } = require('../services/access');
const fin = require('../services/finance');
const notify = require('../services/notify');
const { settle, presentPayment } = require('./finSalesController');

const FIN_DIR = 'uploads/finance';
const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const drop = (file) => file && fs.promises.unlink(path.join(FIN_DIR, path.basename(file.filename || file))).catch(() => {});
const fileFields = (file) => (file ? { storedName: file.filename, originalName: file.originalname.slice(-150) } : {});

const present = (row, keys) => {
    const out = row.toObject();
    delete out.__v;
    out.hasFile = Boolean(out.storedName);
    delete out.storedName;
    return Object.assign(out, fin.major(out, out.currency, keys));
};
const presentBill = (b) => ({ ...present(b, ['amount', 'tax', 'total', 'paid']), outstanding: b.status === 'open' ? fin.fromMinor(b.total - b.paid, b.currency) : 0 });
const presentClaim = (c) => present(c, ['amount']);

const sendFile = (res, row) => {
    const file = row.storedName && path.resolve(FIN_DIR, path.basename(row.storedName));
    if (!file || !fs.existsSync(file)) return fail(res, 404, 'No file');
    return res.download(file, row.originalName);
};

// ---- Vendor bills ----
const findBill = (req, id) => (oid(id) ? Bill.findOne(fin.branchFilter(req, { _id: id })) : null);

// @route   GET /api/admin/fin/bills
const listBills = async (req, res) => {
    const data = await Bill.find(fin.branchFilter(req)).sort({ date: -1, createdAt: -1 }).limit(1000).populate('vendor', 'name');
    const payments = await Payment.find({ bill: { $in: data.map((b) => b._id) } }).sort({ date: 1 });
    res.json({ success: true, data: data.map((b) => ({ ...presentBill(b), payments: payments.filter((p) => String(p.bill) === String(b._id)).map(presentPayment) })) });
};

const buildBill = async (req) => {
    const body = req.body || {};
    const branch = await fin.findBranch(req, body.branch);
    if (!branch) return { error: 'Choose a branch' };
    const vendor = oid(body.vendor) ? await Party.findOne({ _id: body.vendor, kind: 'vendor' }) : null;
    if (!vendor) return { error: 'Choose a vendor' };
    const currency = String(body.currency || branch.currency).toUpperCase();
    if (!fin.isCurrency(currency)) return { error: 'Choose a currency' };
    const amount = fin.toMinor(body.amount, currency);
    const tax = body.tax ? fin.toMinor(body.tax, currency) : 0;
    if (!amount || Number.isNaN(tax)) return { error: 'Enter the amount before tax, and the tax if any' };
    if (!isDay(body.date) || (body.dueDate && !isDay(body.dueDate))) return { error: 'Check the dates' };
    const locked = fin.lockError(await fin.companyFor(branch), body.date);
    if (locked) return { error: locked };
    const billNo = String(body.billNo || '').trim();
    if (billNo && await Bill.exists({ vendor: vendor._id, billNo, status: 'open' })) return { error: 'This bill of this vendor is already entered' };
    return {
        bill: new Bill({
            exchangeRate: await fin.rateOn(currency, branch.currency, body.date),
            branch: branch._id, vendor: vendor._id, billNo, date: body.date, dueDate: body.dueDate || '', category: body.category,
            currency, amount, tax, total: amount + tax, note: body.note, project: String(body.project || '').trim().slice(0, 80), createdBy: req.user._id, ...fileFields(req.file),
        }),
        vendor,
    };
};

// @route   POST /api/admin/fin/bills   (multipart, optional "file")
const createBill = async (req, res) => {
    let saved = false;
    try {
        const { bill, vendor, error } = await buildBill(req);
        if (error) return fail(res, 400, error);
        const branch = await Branch.findById(bill.branch);
        const limit = (await fin.companyFor(branch)).billApprovalAbove;
        const inBranch = bill.currency === branch.currency ? fin.fromMinor(bill.total, bill.currency) : bill.exchangeRate ? fin.fromMinor(bill.total, bill.currency) * bill.exchangeRate : Infinity;
        if (limit > 0 && inBranch > limit) bill.approval = 'pending';
        await bill.save();
        saved = true;
        await audit(req, 'create', 'bill', { id: bill._id, label: `${vendor.name} ${bill.billNo}: ${bill.currency} ${fin.fromMinor(bill.total, bill.currency)}` });
        return res.status(201).json({ success: true, data: presentBill(bill) });
    } finally {
        if (!saved) await drop(req.file);
    }
};

// @route   POST /api/admin/fin/bills/:id/cancel
const cancelBill = async (req, res) => {
    const bill = await findBill(req, req.params.id);
    if (!bill) return fail(res, 404, 'Bill not found');
    const locked = fin.lockError(await fin.companyFor(await Branch.findById(bill.branch)), bill.date);
    if (locked) return fail(res, 400, locked);
    const updated = await Bill.findOneAndUpdate({ _id: bill._id, status: 'open', paid: 0 }, { status: 'cancelled' });
    if (!updated) return fail(res, 400, 'A bill with a payment cannot be cancelled');
    await audit(req, 'cancel', 'bill', { id: bill._id, label: bill.billNo });
    res.json({ success: true });
};

// @route   POST /api/admin/fin/bills/:id/payments
const payBill = async (req, res) => {
    const bill = await findBill(req, req.params.id);
    if (!bill) return fail(res, 404, 'Bill not found');
    if (bill.approval !== 'approved') return fail(res, 400, 'This bill is waiting for approval');
    return settle(req, res, { target: bill, Model: Bill, filter: { status: 'open' }, direction: 'out', link: 'bill', what: `Bill ${bill.billNo}` });
};

// @route   POST /api/admin/fin/bills/:id/approval   { decision: approve | reject }
const decideBill = async (req, res) => {
    const bill = await findBill(req, req.params.id);
    if (!bill || bill.approval !== 'pending') return fail(res, 404, 'No bill is waiting for approval here');
    if (String(bill.createdBy) === String(req.user._id) && req.user.role !== 'super_admin') return fail(res, 403, 'Someone else has to approve a bill you entered');
    const approve = req.body?.decision === 'approve';
    if (!approve && req.body?.decision !== 'reject') return fail(res, 400, 'Choose approve or reject');
    await Bill.updateOne({ _id: bill._id, approval: 'pending' }, approve ? { approval: 'approved', approvedBy: req.user._id } : { approval: 'rejected', approvedBy: req.user._id, status: 'cancelled' });
    await audit(req, approve ? 'approve' : 'reject', 'bill', { id: bill._id, label: bill.billNo });
    return res.json({ success: true });
};

// A debit note reduces what is owed on a bill: the vendor credits you. It is a bill with negative amounts, so the books and the statement follow without extra work.
// @route   POST /api/admin/fin/bills/:id/debit-note   { date, amount, tax, note }
const debitNote = async (req, res) => {
    const bill = await findBill(req, req.params.id);
    if (!bill || bill.status !== 'open' || bill.debitFor) return fail(res, 404, 'Bill not found');
    const amount = fin.toMinor(req.body?.amount, bill.currency);
    const tax = req.body?.tax ? fin.toMinor(req.body.tax, bill.currency) : 0;
    if (!amount || Number.isNaN(tax)) return fail(res, 400, 'Enter the amount before tax, and the tax if any');
    if (!isDay(req.body?.date)) return fail(res, 400, 'Choose the date');
    const locked = fin.lockError(await fin.companyFor(await Branch.findById(bill.branch)), req.body.date);
    if (locked) return fail(res, 400, locked);
    const total = amount + tax;
    // It can never take more off than what is still owed.
    const claimed = await Bill.findOneAndUpdate({ _id: bill._id, status: 'open', $expr: { $lte: [{ $add: ['$paid', total] }, '$total'] } }, { $inc: { paid: total } });
    if (!claimed) return fail(res, 400, 'This is more than what is still owed');
    const count = await Bill.countDocuments({ debitFor: bill._id });
    const note = await Bill.create({
        branch: bill.branch, vendor: bill.vendor, billNo: `DN${count + 1}-${bill.billNo}`.slice(0, 60), date: req.body.date, category: bill.category, currency: bill.currency,
        amount: -amount, tax: -tax, total: -total, paid: -total, exchangeRate: bill.exchangeRate, note: String(req.body?.note || '').slice(0, 500), debitFor: bill._id, project: bill.project, createdBy: req.user._id,
    });
    await audit(req, 'create', 'debit note', { id: note._id, label: `${note.billNo}: ${bill.currency} ${fin.fromMinor(total, bill.currency)}` });
    return res.status(201).json({ success: true, data: presentBill(note) });
};

const billFile = async (req, res) => {
    const bill = await findBill(req, req.params.id);
    return bill ? sendFile(res, bill) : fail(res, 404, 'Bill not found');
};

// ---- Expense claims ----
const ownEmployee = (req) => Employee.findOne({ user: req.user._id });
const claimLabel = (claim, name) => ({ id: claim._id, label: `${name}: ${claim.category} ${claim.currency} ${fin.fromMinor(claim.amount, claim.currency)}` });

// @route   GET /api/admin/fin/claims/mine
const myClaims = async (req, res) => {
    const employee = await ownEmployee(req);
    if (!employee) return fail(res, 404, 'No employee record');
    const [data, branch] = await Promise.all([ExpenseClaim.find({ employee: employee._id }).sort({ date: -1, createdAt: -1 }).limit(200), Branch.findById(employee.branch)]);
    res.json({ success: true, data: data.map(presentClaim), currency: branch.currency, today: clock(branch.timezone).day, categories: ((await fin.companyFor(branch)).expenseCategories || []).map((c) => c.name) });
};

// @route   POST /api/admin/fin/claims   (multipart, optional "file")
const createClaim = async (req, res) => {
    let saved = false;
    try {
        const employee = await ownEmployee(req);
        if (!employee || employee.status === 'exited') return fail(res, 404, 'No employee record');
        const branch = await Branch.findById(employee.branch);
        const { date, category, description } = req.body || {};
        const currency = String(req.body?.currency || branch.currency).toUpperCase();
        if (!fin.isCurrency(currency)) return fail(res, 400, 'Choose a currency');
        const amount = fin.toMinor(req.body?.amount, currency);
        if (!amount) return fail(res, 400, 'Enter the amount');
        if (!isDay(date) || date > clock(branch.timezone).day) return fail(res, 400, 'Choose a day up to today');
        const claim = await ExpenseClaim.create({ branch: branch._id, employee: employee._id, date, category, description, currency, amount, ...fileFields(req.file) });
        saved = true;
        await audit(req, 'apply', 'expense', claimLabel(claim, employee.name));
        notify.toApprover(employee, `Expense claim from ${employee.name}`, [`${claim.category}: ${claim.currency} ${fin.fromMinor(claim.amount, claim.currency)} is waiting for approval.`]);
        return res.status(201).json({ success: true, data: presentClaim(claim) });
    } finally {
        if (!saved) await drop(req.file);
    }
};

// Who may see and decide a claim: finance with "approve", or a manager above the claimant.
const reach = async (req) => {
    const team = (await teamIds(req.user._id)).filter((id) => id !== String(req.user._id));
    const managed = await Employee.find({ user: { $in: team } }).distinct('_id');
    const clauses = [{ employee: { $in: managed } }];
    if (req.fin.includes('view')) clauses.push(fin.branchFilter(req));
    return { managed: managed.map(String), filter: { $or: clauses } };
};

// @route   GET /api/admin/fin/claims   (everyone's claims this person may see)
const listClaims = async (req, res) => {
    const { managed, filter } = await reach(req);
    const own = await ownEmployee(req);
    const data = await ExpenseClaim.find(filter).sort({ date: -1, createdAt: -1 }).limit(1000).populate('employee', 'name code');
    res.json({
        success: true,
        data: data.map((c) => {
            const mine = own && String(c.employee?._id) === String(own._id);
            return {
                ...presentClaim(c),
                canDecide: !mine && c.status === 'pending' && (req.fin.includes('approve') || managed.includes(String(c.employee?._id))),
                canPay: !mine && c.status === 'approved' && req.fin.includes('edit'),
            };
        }),
    });
};

const findClaim = async (req, id) => {
    if (!oid(id)) return null;
    const claim = await ExpenseClaim.findById(id).populate('employee', 'name user workEmail');
    if (!claim) return null;
    if (String(claim.employee?.user || '') === String(req.user._id)) return { claim, own: true, managed: false };
    const { filter } = await reach(req);
    const visible = await ExpenseClaim.exists({ $and: [{ _id: claim._id }, filter] });
    if (!visible) return null;
    const team = await teamIds(req.user._id);
    return { claim, own: false, managed: team.includes(String(claim.employee?.user || '')) };
};

// @route   PATCH /api/admin/fin/claims/:id   { status: approved | rejected | cancelled }
const decideClaim = async (req, res) => {
    const found = await findClaim(req, req.params.id);
    if (!found) return fail(res, 404, 'Claim not found');
    const { claim, own, managed } = found;
    const { status, note = '' } = req.body || {};
    // A manager's say ends at the branch limit; above it Finance decides.
    if (status === 'approved' && !own && !req.fin.includes('approve')) {
        const branch = await Branch.findById(claim.branch);
        const limit = (await fin.companyFor(branch)).managerClaimLimit;
        if (limit && claim.amount > fin.toMinor(limit, claim.currency)) return fail(res, 403, `Above ${claim.currency} ${limit} Finance has to approve`);
    }
    if (status === 'cancelled') {
        if (!own) return fail(res, 403, 'Only the person who claimed it can cancel it');
    } else if (['approved', 'rejected'].includes(status)) {
        if (own) return fail(res, 403, 'Someone else has to decide your own claim');
        if (!managed && !req.fin.includes('approve')) return fail(res, 403, 'You do not have permission for this action');
    } else return fail(res, 400, 'Invalid status');
    const updated = await ExpenseClaim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' }, { status, decidedBy: req.user._id, decisionNote: String(note).slice(0, 300) }, { new: true }
    );
    if (!updated) return fail(res, 400, 'This claim is already decided');
    await audit(req, status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : 'cancel', 'expense', claimLabel(updated, claim.employee.name));
    if (!own) notify.toEmployee(claim.employee, `Your expense claim was ${status}`, [`${updated.category} of ${updated.date}.`, updated.decisionNote].filter(Boolean));
    res.json({ success: true, data: presentClaim(updated) });
};

// @route   POST /api/admin/fin/claims/:id/pay   { date, method, reference }
const payClaim = async (req, res) => {
    if (oid(req.params.id) && await PayRun.exists({ status: { $in: ['approved'] }, 'items.claims': String(req.params.id) })) return fail(res, 400, 'This claim is being paid with the salary in an approved payroll');
    const found = await findClaim(req, req.params.id);
    if (!found || !req.fin.includes('view')) return fail(res, 404, 'Claim not found');
    if (found.own) return fail(res, 403, 'Someone else has to pay your own claim');
    const { claim } = found;
    const { date, method = '', reference = '' } = req.body || {};
    if (!isDay(date)) return fail(res, 400, 'Choose the payment date');
    const locked = fin.lockError(await fin.companyFor(await Branch.findById(claim.branch)), date);
    if (locked) return fail(res, 400, locked);
    const updated = await ExpenseClaim.findOneAndUpdate({ _id: claim._id, status: 'approved' }, { status: 'paid', paidOn: date }, { new: true });
    if (!updated) return fail(res, 400, 'Only an approved claim can be paid');
    await Payment.create({ direction: 'out', branch: claim.branch, date, currency: claim.currency, amount: claim.amount, method, reference, claim: claim._id, createdBy: req.user._id });
    await audit(req, 'pay', 'expense', claimLabel(updated, claim.employee.name));
    notify.toEmployee(claim.employee, 'Your expense claim was paid', [`${updated.category} of ${updated.date}, paid on ${date}.`]);
    res.json({ success: true, data: presentClaim(updated) });
};

const claimFile = async (req, res) => {
    const found = await findClaim(req, req.params.id);
    return found ? sendFile(res, found.claim) : fail(res, 404, 'Claim not found');
};

module.exports = {
    decideBill, debitNote,
    FIN_DIR, listBills, createBill, cancelBill, payBill, billFile, myClaims, createClaim, listClaims, decideClaim, payClaim, claimFile,
};
