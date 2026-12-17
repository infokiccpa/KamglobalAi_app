// Assets, performance reviews, training, timesheets, exits and biometric import.
const mongoose = require('mongoose');
const { closeLogins } = require('../services/reminders');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { Attendance, LeaveType } = require('../models/Hr');
const { SalaryStructure, Loan } = require('../models/Payroll');
const { FinDocument, Party, ExpenseClaim } = require('../models/Finance');
const { Asset, Review, Training, Timesheet, Exit } = require('../models/Extras');
const { audit } = require('../services/audit');
const hr = require('../services/hr');
const fin = require('../services/finance');
const { balance } = hr;
const { gratuity, settingsFor, loanBalances } = require('../services/payroll');
const { grantFor } = require('../services/access');
const notify = require('../services/notify');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const mine = (req) => Employee.findOne({ user: req.user._id });
// Ids of the employees this person's HR role reaches.
const reach = async (req) => Employee.find(await hr.employeeFilter(req)).distinct('_id');
const found = async (req, id) => (oid(id) ? hr.findEmployee(req, id) : null);
const manages = (req, permission) => req.hr.includes(permission);
const note = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });

// ---- Assets ----
const listAssets = async (req, res) => {
    const filter = req.hrScope === 'all' ? {} : { branch: req.user.branch || new mongoose.Types.ObjectId() };
    const data = await Asset.find(filter).sort({ tag: 1 }).limit(2000).populate('holder', 'name code');
    res.json({ success: true, data });
};
const saveAsset = async (req, res) => {
    let asset = new Asset();
    if (req.params.id) asset = oid(req.params.id) ? await Asset.findById(req.params.id) : null;
    if (!asset) return fail(res, 404, 'Not found');
    ['branch', 'tag', 'name', 'kind', 'serial', 'note'].forEach((k) => { if (req.body?.[k] !== undefined) asset[k] = req.body[k]; });
    await asset.validate();
    if (await Asset.exists({ tag: asset.tag, _id: { $ne: asset._id } })) return fail(res, 409, 'This tag is already used');
    await asset.save();
    await audit(req, req.params.id ? 'update' : 'create', 'asset', { id: asset._id, label: `${asset.tag} ${asset.name}` });
    return res.status(req.params.id ? 200 : 201).json({ success: true, data: asset });
};
// @route   POST /api/admin/hr/assets/:id/move   { employee } | { action: 'return' | 'retire' }
const moveAsset = async (req, res) => {
    const asset = oid(req.params.id) ? await Asset.findById(req.params.id) : null;
    if (!asset) return fail(res, 404, 'Not found');
    const today = new Date().toISOString().slice(0, 10);
    const { action, employee } = req.body || {};
    if (action === 'return' || action === 'retire') {
        if (action === 'retire' && asset.status === 'assigned') return fail(res, 400, 'Take it back first');
        const open = asset.history.find((h) => !h.returned);
        if (open) open.returned = today;
        asset.set({ holder: null, status: action === 'retire' ? 'retired' : 'available' });
    } else {
        if (asset.status !== 'available') return fail(res, 400, 'This asset is not free');
        const person = await found(req, employee);
        if (!person) return fail(res, 400, 'Choose an employee');
        asset.set({ holder: person._id, status: 'assigned' });
        asset.history.push({ name: person.name, issued: today, returned: '' });
        notify.toEmployee(person, `Issued to you: ${asset.name}`, [`Tag ${asset.tag}.`]);
    }
    await asset.save();
    await audit(req, action || 'issue', 'asset', { id: asset._id, label: `${asset.tag} ${asset.name}` });
    return res.json({ success: true });
};

// ---- Performance reviews ----
const listReviews = async (req, res) => {
    const own = await mine(req);
    const ids = manages(req, 'view') ? await reach(req) : [own?._id].filter(Boolean);
    const data = await Review.find({ employee: { $in: ids } }).sort({ createdAt: -1 }).limit(500).populate('employee', 'name code user');
    res.json({ success: true, data: data.map((r) => ({ ...r.toObject(), own: String(r.employee?._id) === String(own?._id) })) });
};
const createReview = async (req, res) => {
    const person = await found(req, req.body?.employee);
    if (!person || !manages(req, 'approve')) return fail(res, 403, 'You cannot review this person');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to set up your review');
    const review = await Review.create({ employee: person._id, cycle: req.body.cycle, goals: req.body.goals });
    await audit(req, 'create', 'review', note(person, review.cycle));
    notify.toEmployee(person, 'A performance review is open for you', [`${review.cycle}: add your own ratings.`], '/admin/reviews');
    return res.status(201).json({ success: true });
};
// The employee rates themselves first; then their manager rates and closes it.
const updateReview = async (req, res) => {
    const review = oid(req.params.id) ? await Review.findById(req.params.id).populate('employee') : null;
    if (!review) return fail(res, 404, 'Not found');
    const own = hr.isSelf(req, review.employee);
    if (!own && !(manages(req, 'approve') && await found(req, review.employee._id))) return fail(res, 404, 'Not found');
    if (review.status === 'closed') return fail(res, 400, 'This review is closed');
    const ratings = Array.isArray(req.body?.ratings) ? req.body.ratings : [];
    review.goals.forEach((goal, i) => { if (ratings[i] !== undefined) goal[own ? 'selfRating' : 'rating'] = ratings[i]; });
    if (req.body?.comment !== undefined) review[own ? 'selfComment' : 'managerComment'] = req.body.comment;
    review.status = own ? 'self_done' : 'closed';
    await review.save();
    await audit(req, 'update', 'review', note(review.employee, review.cycle));
    if (own) notify.toApprover(review.employee, `${review.employee.name} has sent their review ratings`, [`${review.cycle} is waiting for your rating.`], '/admin/reviews');
    else notify.toEmployee(review.employee, 'Your performance review is closed', [`${review.cycle}.`], '/admin/reviews');
    return res.json({ success: true });
};

// ---- Training ----
const listTraining = async (req, res) => {
    const ids = manages(req, 'view') ? await reach(req) : [(await mine(req))?._id].filter(Boolean);
    const allowed = new Set(ids.map(String));
    const data = await Training.find(manages(req, 'edit') ? {} : { 'attendees.employee': { $in: ids } }).sort({ date: -1 }).limit(500).populate('attendees.employee', 'name');
    res.json({ success: true, data: data.map((t) => ({ ...t.toObject(), attendees: t.attendees.filter((a) => a.employee && allowed.has(String(a.employee._id))) })) });
};
const saveTraining = async (req, res) => {
    let item = new Training();
    if (req.params.id) item = oid(req.params.id) ? await Training.findById(req.params.id) : null;
    if (!item) return fail(res, 404, 'Not found');
    ['title', 'date', 'hours', 'trainer', 'attendees'].forEach((k) => { if (req.body?.[k] !== undefined) item[k] = req.body[k]; });
    await item.save();
    await audit(req, req.params.id ? 'update' : 'create', 'training', { id: item._id, label: item.title });
    if (!req.params.id) {
        const invited = await Employee.find({ _id: { $in: item.attendees.map((a) => a.employee) } });
        invited.forEach((person) => notify.toEmployee(person, `Training: ${item.title}`, [`You are invited on ${item.date}.`], '/admin/training'));
    }
    return res.status(req.params.id ? 200 : 201).json({ success: true });
};

// ---- Timesheets ----
const listTimesheets = async (req, res) => {
    const own = await mine(req);
    const ids = manages(req, 'view') ? await reach(req) : [own?._id].filter(Boolean);
    const month = /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : new Date().toISOString().slice(0, 7);
    const data = await Timesheet.find({ employee: { $in: ids }, date: { $gte: `${month}-01`, $lte: `${month}-31` } }).sort({ date: -1 }).limit(3000).populate('employee', 'name');
    res.json({ success: true, month, data: data.map((t) => ({ ...t.toObject(), own: String(t.employee?._id) === String(own?._id) })) });
};
const addTimesheet = async (req, res) => {
    const own = await mine(req);
    if (!own) return fail(res, 404, 'No employee record');
    const { date, project, hours, note: text, billable } = req.body || {};
    if (!hr.isDay(date) || date > clockDay(await Branch.findById(own.branch))) return fail(res, 400, 'Choose a day up to today');
    const sameDay = await Timesheet.find({ employee: own._id, date, status: { $ne: 'rejected' } });
    if (sameDay.reduce((t, s) => t + s.hours, 0) + Number(hours) > 24) return fail(res, 400, 'A day has only 24 hours');
    await Timesheet.create({ employee: own._id, date, project, hours, note: text, billable });
    return res.status(201).json({ success: true });
};
const clockDay = (branch) => hr.clock(branch.timezone).day;
const decideTimesheet = async (req, res) => {
    const sheet = oid(req.params.id) ? await Timesheet.findById(req.params.id).populate('employee') : null;
    if (!sheet || !(await found(req, sheet.employee._id))) return fail(res, 404, 'Not found');
    if (hr.isSelf(req, sheet.employee) || !manages(req, 'approve')) return fail(res, 403, 'Someone else has to approve your hours');
    if (!['approved', 'rejected'].includes(req.body?.status)) return fail(res, 400, 'Invalid status');
    if (sheet.invoice) return fail(res, 400, 'These hours are already invoiced');
    sheet.status = req.body.status;
    await sheet.save();
    await audit(req, req.body.status === 'approved' ? 'approve' : 'reject', 'timesheet', note(sheet.employee, `${sheet.hours}h ${sheet.project} ${sheet.date}`));
    notify.toEmployee(sheet.employee, `Your hours were ${sheet.status}`, [`${sheet.hours}h on ${sheet.project}, ${sheet.date}.`], '/admin/timesheets');
    return res.json({ success: true });
};
// Turns approved billable hours of one project into a draft invoice.
// @route   POST /api/admin/hr/timesheets/invoice   { project, customer, rate }
const invoiceHours = async (req, res) => {
    const money = await grantFor(req.user.role, 'fin');
    if (!money.actions.includes('edit')) return fail(res, 403, 'Only Finance can invoice hours');
    req.finScope = money.scope;
    const { project } = req.body || {};
    const customer = oid(req.body?.customer) ? await Party.findOne({ _id: req.body.customer, kind: 'customer' }) : null;
    if (!customer) return fail(res, 400, 'Choose a customer');
    const open = await Timesheet.find({ project: String(project), status: 'approved', billable: true, invoice: null }).populate('employee', 'branch');
    if (!open.length) return fail(res, 400, 'No approved hours waiting for this project');
    const branch = await fin.findBranch(req, open[0].employee.branch);
    if (!branch) return fail(res, 403, 'These hours belong to another branch');
    const rows = open.filter((s) => String(s.employee.branch) === String(branch._id));
    const hours = rows.reduce((t, s) => t + s.hours, 0);
    const company = await fin.companyFor(branch);
    const taxType = fin.defaultTaxType(company, branch, customer);
    const taxRate = ['intra', 'inter'].includes(taxType) ? Math.max(...company.taxRates.filter((r) => r <= 18), 0) : 0;
    const totals = fin.computeTotals([{ description: `${project}: ${hours} hour(s)`, qty: hours, rate: req.body.rate, taxRate }], branch.currency, taxType);
    if (totals.error) return fail(res, 400, totals.error);
    const date = clockDay(branch);
    const invoice = await FinDocument.create({
        kind: 'invoice', branch: branch._id, customer: customer._id, date, dueDate: hr.addDays(date, company.dueDays),
        currency: branch.currency, taxType, terms: company.terms, createdBy: req.user._id, ...totals,
    });
    await Timesheet.updateMany({ _id: { $in: rows.map((s) => s._id) } }, { invoice: invoice._id });
    await audit(req, 'create', 'invoice', { id: invoice._id, label: `${hours} hour(s) of ${project}` });
    return res.status(201).json({ success: true, data: { _id: invoice._id } });
};

// ---- Exit and final settlement ----
const CLEARANCE = ['Hand over work', 'Return company assets', 'Remove system access', 'Settle advances and claims'];
const presentExit = (e) => ({ ...e.toObject(), settlement: e.settlement.map((l) => ({ name: l.name, amount: fin.fromMinor(l.amount, e.currency) })), total: fin.fromMinor(e.settlement.reduce((t, l) => t + l.amount, 0), e.currency) });
const listExits = async (req, res) => {
    const data = await Exit.find({ employee: { $in: await reach(req) } }).sort({ lastDay: -1 }).limit(500).populate('employee', 'name code');
    res.json({ success: true, data: data.map(presentExit) });
};
// Starting lines: gratuity and unused paid leave, on basic pay. HR checks and changes them.
const startExit = async (req, res) => {
    const person = await found(req, req.body?.employee);
    if (!person) return fail(res, 400, 'Choose an employee');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to handle your exit');
    if (await Exit.exists({ employee: person._id, status: 'open' })) return fail(res, 409, 'An exit is already open for this person');
    const branch = await Branch.findById(person.branch);
    const exit = new Exit({ employee: person._id, resignedOn: req.body.resignedOn, lastDay: req.body.lastDay, reason: req.body.reason, currency: branch.currency, clearance: CLEARANCE.map((text) => ({ text })) });
    await exit.validate();
    const structure = await SalaryStructure.findOne({ employee: person._id }).lean();
    const basic = structure?.components.find((c) => c.type === 'earning')?.amount || 0;
    const rule = (await settingsFor(branch)).gratuity;
    const lines = [];
    const service = gratuity(basic, person.joinedOn, exit.lastDay, rule);
    if (service.amount) lines.push({ name: `End of service (${service.years} years)`, amount: service.amount });
    const types = await LeaveType.find({ active: true, paid: true, branch: { $in: [null, person.branch] }, carryForwardMax: { $gt: 0 } });
    let days = 0;
    for (const type of types) days += Math.max(0, (await balance(person, type, Number(exit.lastDay.slice(0, 4)))).left);
    if (days && basic) lines.push({ name: `Unused leave (${days} days)`, amount: Math.round((basic / rule.monthDays) * days) });
    exit.settlement = lines;
    await exit.save();
    person.set({ status: 'notice', exitedOn: exit.lastDay });
    await person.save();
    await audit(req, 'create', 'exit', note(person, `last day ${exit.lastDay}`));
    return res.status(201).json({ success: true });
};
const updateExit = async (req, res) => {
    const exit = oid(req.params.id) ? await Exit.findById(req.params.id).populate('employee') : null;
    if (!exit || !(await found(req, exit.employee._id))) return fail(res, 404, 'Not found');
    if (hr.isSelf(req, exit.employee)) return fail(res, 403, 'Someone else has to handle your exit');
    const { clearance, settlement, close, paidOn } = req.body || {};
    if (paidOn !== undefined) {
        if (paidOn && !hr.isDay(paidOn)) return fail(res, 400, 'Choose the payment date');
        if (paidOn && exit.status !== 'closed') return fail(res, 400, 'Close the exit before recording the payment');
        exit.paidOn = paidOn;
    }
    if (exit.status === 'closed') {
        if (paidOn === undefined) return fail(res, 400, 'This exit is closed');
        await exit.save();
        return res.json({ success: true });
    }
    if (Array.isArray(clearance)) exit.clearance = clearance;
    if (Array.isArray(settlement)) {
        exit.settlement = settlement.map((l) => {
            const value = Number(l?.amount);
            // Recoveries are negative.
            return { name: l?.name, amount: Math.sign(value) * fin.toMinor(Math.abs(value), exit.currency) };
        });
    }
    if (close) {
        if (exit.clearance.some((c) => !c.done)) return fail(res, 400, 'Finish the clearance steps first');
        if (await Asset.exists({ holder: exit.employee._id })) return fail(res, 400, 'This person still holds company assets');
        if (await ExpenseClaim.exists({ employee: exit.employee._id, status: { $in: ['pending', 'approved'] } })) return fail(res, 400, 'This person has expense claims that are not paid or rejected yet');
        // Loans still owed have to be recovered in the settlement (as negative lines) before the exit can close.
        const loans = await Loan.find({ employee: exit.employee._id });
        const owing = [...(await loanBalances(loans))].filter(([, left]) => left > 0);
        const owed = owing.reduce((t, [, left]) => t + left, 0);
        const recovered = exit.settlement.reduce((t, l) => t + (l.amount < 0 ? -l.amount : 0), 0);
        if (owed > recovered) return fail(res, 400, `This person still owes ${fin.fromMinor(owed, exit.currency)} on loans. Recover it with a negative line in the settlement, or record the repayment first`);
        for (const [id, left] of owing) await Loan.updateOne({ _id: id }, { $push: { settled: { date: exit.lastDay, amount: left } } });
        exit.status = 'closed';
        await Employee.updateOne({ _id: exit.employee._id }, { status: 'exited', exitedOn: exit.lastDay });
    }
    await exit.save();
    if (close) await closeLogins();
    await audit(req, close ? 'close' : 'update', 'exit', note(exit.employee, `last day ${exit.lastDay}`));
    return res.json({ success: true });
};

// ---- Biometric machine export ----
// Lines of "employee code, date, in, out" from any machine that can export CSV.
// @route   POST /api/admin/hr/attendance/import   { rows: [{ code, date, in, out }] }
const importAttendance = async (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 5000) : [];
    if (!rows.length) return fail(res, 400, 'No rows to import');
    const staff = await Employee.find(await hr.employeeFilter(req)).populate('branch');
    const byCode = new Map(staff.map((e) => [e.code.toUpperCase(), e]));
    let done = 0;
    const problems = [];
    for (const [i, row] of rows.entries()) {
        const person = byCode.get(String(row.code || '').trim().toUpperCase());
        const [date, inTime, outTime] = [row.date, row.in, row.out].map((v) => String(v || '').trim());
        if (!person || hr.isSelf(req, person) || !hr.isDay(date) || !hr.isTime(inTime) || (outTime && !hr.isTime(outTime))) {
            problems.push(i + 1);
        } else {
            await Attendance.updateOne({ employee: person._id, date }, { in: inTime, out: outTime, ...(await hr.marks(inTime, person.branch, person, date)), source: 'import' }, { upsert: true });
            done += 1;
        }
    }
    await audit(req, 'import', 'attendance', { label: `${done} row(s)` });
    return res.json({ success: true, data: { done, skipped: problems.length, lines: problems.slice(0, 20) } });
};

module.exports = {
    listAssets, saveAsset, moveAsset, listReviews, createReview, updateReview, listTraining, saveTraining,
    listTimesheets, addTimesheet, decideTimesheet, invoiceHours, listExits, startExit, updateExit, importAttendance,
};
