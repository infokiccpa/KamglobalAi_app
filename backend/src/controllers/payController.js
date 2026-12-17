// Salaries, the monthly pay run, payslips and the bank file.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { SalaryStructure, PayRun, Loan } = require('../models/Payroll');
const { ExpenseClaim } = require('../models/Finance');
const { audit } = require('../services/audit');
const { allBranches, isDay } = require('../services/hr');
const fin = require('../services/finance');
const secrets = require('../services/secrets');
const { calculate, settingsFor, loanBalances } = require('../services/payroll');
const { notifyPeople, toRole } = require('../services/notify');
const User = require('../models/User');
const { csvCell } = require('../utils/http');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const reaches = (req, branchId) => req.payScope === 'all' || String(branchId) === String(req.user.branch);
const findBranch = async (req, id) => (oid(id) && reaches(req, id) ? Branch.findById(id) : null);
const findRun = async (req, id) => {
    const run = oid(id) ? await PayRun.findById(id) : null;
    return run && reaches(req, run.branch) ? run : null;
};
const label = (run) => ({ id: run._id, label: `Payroll ${run.month} (${run.currency})` });

const lines = (list, currency) => list.map((l) => ({ name: l.name, amount: fin.fromMinor(l.amount, currency) }));
const presentItem = (item, currency) => ({
    ...item,
    ...fin.major(item, currency, ['gross', 'totalDeductions', 'net', 'reimbursed']),
    reimbursements: (item.reimbursements || []).map((x) => ({ ...x, amount: fin.fromMinor(x.amount, currency) })),
    earnings: lines(item.earnings, currency),
    deductions: lines(item.deductions, currency),
    employer: lines(item.employer, currency),
    extras: (item.extras || []).map((x) => ({ ...x, amount: fin.fromMinor(x.amount, currency) })),
});
const totals = (run) => {
    const add = (pick) => fin.fromMinor(run.items.reduce((t, i) => t + pick(i), 0), run.currency);
    return { people: run.items.length, gross: add((i) => i.gross), net: add((i) => i.net), employer: add((i) => i.employer.reduce((t, l) => t + l.amount, 0)) };
};
const head = (run) => ({ _id: run._id, branch: run.branch, month: run.month, currency: run.currency, status: run.status, paidOn: run.paidOn, totals: totals(run) });

// Components or extras from a request, in smallest units. Null when something is wrong.
const readLines = (input, currency) => {
    if (!Array.isArray(input) || input.length > 30) return null;
    const out = input.map((c) => ({ name: String(c?.name || '').trim().slice(0, 80), type: c?.type, amount: fin.toMinor(c?.amount, currency) }));
    return out.every((c) => c.name && ['earning', 'deduction'].includes(c.type) && !Number.isNaN(c.amount)) ? out : null;
};

// ---- Setup ----
// @route   GET /api/admin/pay/setup?branch=
const getSetup = async (req, res) => {
    const branches = (await allBranches()).filter((b) => reaches(req, b._id));
    const branch = branches.find((b) => String(b._id) === String(req.query.branch)) || branches[0];
    if (!branch) return res.json({ success: true, data: { branches: [], employees: [] } });
    const employees = await Employee.find({ branch: branch._id, status: { $ne: 'exited' } }).select('name code designation').sort({ name: 1 });
    const structures = await SalaryStructure.find({ employee: { $in: employees.map((e) => e._id) } }).lean();
    const settings = await settingsFor(branch);
    return res.json({
        success: true,
        data: {
            branches, branch: branch._id, currency: branch.currency,
            settings: { divisor: settings.divisor, deductAbsent: settings.deductAbsent, rules: settings.rules, gratuity: settings.gratuity, incomeTax: settings.incomeTax },
            employees: employees.map((e) => {
                const found = structures.find((s) => String(s.employee) === String(e._id));
                return {
                    _id: e._id, name: e.name, code: e.code, designation: e.designation,
                    components: found ? found.components.map((c) => ({ name: c.name, type: c.type, amount: fin.fromMinor(c.amount, branch.currency) })) : [],
                    revisions: (found?.revisions || []).map((r) => ({ from: r.from, total: fin.fromMinor(r.components.filter((c) => c.type === 'earning').reduce((t, c) => t + c.amount, 0), branch.currency) })),
                };
            }),
        },
    });
};

// @route   PUT /api/admin/pay/settings/:branch
const saveSettings = async (req, res) => {
    const branch = await findBranch(req, req.params.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const settings = await settingsFor(branch);
    ['divisor', 'deductAbsent', 'overtime', 'rules', 'gratuity', 'incomeTax'].forEach((key) => { if (req.body?.[key] !== undefined) settings[key] = req.body[key]; });
    await settings.save();
    await audit(req, 'update', 'payroll rules', { id: settings._id, label: `${branch.name}: ${settings.rules.length} rule(s)` });
    res.json({ success: true });
};

// @route   PUT /api/admin/pay/structures/:employee   { components, from }
const saveStructure = async (req, res) => {
    const employee = oid(req.params.employee) ? await Employee.findById(req.params.employee) : null;
    if (!employee || !reaches(req, employee.branch)) return fail(res, 404, 'Employee not found');
    if (req.user.role !== 'super_admin' && String(employee.user || '') === String(req.user._id)) return fail(res, 403, 'Someone else has to set your salary');
    const branch = await Branch.findById(employee.branch);
    const components = readLines(req.body?.components, branch.currency);
    if (!components) return fail(res, 400, 'Give each line a name, a type and an amount');
    if (components.length && components[0].type !== 'earning') return fail(res, 400, 'The first line is basic pay, so it must be an earning');
    const old = await SalaryStructure.findOne({ employee: employee._id }).lean();
    // A salary entered before versions were kept counts as having applied all along.
    const before = old?.revisions?.length ? old.revisions : old?.components?.length ? [{ from: '2000-01', components: old.components }] : [];
    // A first salary applies to any month unless a start is given; a change starts this month unless told otherwise.
    const from = req.body.from || (before.length ? new Date().toISOString().slice(0, 7) : '2000-01');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(from)) return fail(res, 400, 'Choose the month it applies from');
    const revisions = [...before.filter((r) => r.from !== from), { from, components }].sort((x, y) => x.from.localeCompare(y.from));
    await SalaryStructure.updateOne({ employee: employee._id }, { components: revisions.at(-1).components, revisions, currency: branch.currency }, { upsert: true, runValidators: true });
    // The figures themselves stay out of the audit log, which more people can read.
    await audit(req, 'update', 'salary', { id: employee._id, label: `${employee.code} ${employee.name}` });
    return res.json({ success: true });
};

// ---- Monthly run ----
const listRuns = async (req, res) => {
    const filter = req.payScope === 'all' ? {} : { branch: req.user.branch || new mongoose.Types.ObjectId() };
    const runs = await PayRun.find(filter).sort({ month: -1 }).limit(120);
    res.json({ success: true, data: runs.map(head) });
};

// @route   POST /api/admin/pay/runs   { branch, month }
const createRun = async (req, res) => {
    const branch = await findBranch(req, req.body?.branch);
    const { month } = req.body || {};
    if (!branch) return fail(res, 400, 'Choose a branch');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return fail(res, 400, 'Choose the month');
    if (await PayRun.exists({ branch: branch._id, month })) return fail(res, 409, 'Payroll for this month already exists');
    const { items, skipped } = await calculate(branch, month);
    if (!items.length) return fail(res, 400, 'No employee here has a salary set up for this month');
    const run = await PayRun.create({ branch: branch._id, month, currency: branch.currency, items, createdBy: req.user._id });
    await audit(req, 'create', 'payroll', label(run));
    toRole('pay', 'approve', { branch: branch._id, except: req.user._id }, `Payroll ${month} is ready for approval`, [`${branch.name}: ${items.length} employee(s).`], `/admin/pay/runs/${run._id}`);
    return res.status(201).json({ success: true, data: { _id: run._id, skipped } });
};

const getRun = async (req, res) => {
    const run = await findRun(req, req.params.id);
    if (!run) return fail(res, 404, 'Not found');
    return res.json({ success: true, data: { ...head(run), items: run.items.map((i) => presentItem(i, run.currency)) } });
};

const rebuild = async (run, keep) => {
    const { items } = await calculate(await Branch.findById(run.branch), run.month, keep);
    run.items = items;
    run.markModified('items');
    await run.save();
};
const extrasOf = (run) => new Map(run.items.map((i) => [i.employee, i.extras || []]));

// @route   POST /api/admin/pay/runs/:id/recalculate
const recalculate = async (req, res) => {
    const run = await findRun(req, req.params.id);
    if (!run) return fail(res, 404, 'Not found');
    if (run.status !== 'draft') return fail(res, 400, 'An approved payroll cannot change');
    await rebuild(run, extrasOf(run));
    return res.json({ success: true });
};

// One-off earnings or deductions for a person this month, such as a bonus or an advance recovered.
// @route   PUT /api/admin/pay/runs/:id/extras/:employee   { extras }
const saveExtras = async (req, res) => {
    const run = await findRun(req, req.params.id);
    if (!run) return fail(res, 404, 'Not found');
    if (run.status !== 'draft') return fail(res, 400, 'An approved payroll cannot change');
    if (!run.items.some((i) => i.employee === req.params.employee)) return fail(res, 404, 'Not in this payroll');
    const extras = readLines(req.body?.extras, run.currency);
    if (!extras) return fail(res, 400, 'Give each line a name, a type and an amount');
    await rebuild(run, extrasOf(run).set(req.params.employee, extras));
    await audit(req, 'update', 'payroll', label(run));
    return res.json({ success: true });
};

const deleteRun = async (req, res) => {
    const run = await findRun(req, req.params.id);
    if (!run) return fail(res, 404, 'Not found');
    if (run.status !== 'draft') return fail(res, 400, 'Only a draft can be deleted');
    await run.deleteOne();
    await audit(req, 'delete', 'payroll', label(run));
    return res.json({ success: true });
};

// @route   POST /api/admin/pay/runs/:id/approve
const approveRun = async (req, res) => {
    const found = await findRun(req, req.params.id);
    if (!found) return fail(res, 404, 'Not found');
    if (req.user.role !== 'super_admin' && String(found.createdBy) === String(req.user._id)) return fail(res, 403, 'Someone else has to approve a payroll you prepared');
    if (found.items.some((i) => i.net < 0)) return fail(res, 400, 'Someone’s deductions are larger than their pay. Correct that first.');
    // Another month may have taken an instalment since this draft was worked out.
    const owed = await loanBalances(await Loan.find({ _id: { $in: found.items.flatMap((i) => (i.loans || []).map((l) => l.id)) } }).lean());
    if (found.items.some((i) => (i.loans || []).some((l) => l.amount > (owed.get(l.id) ?? 0)))) return fail(res, 400, 'A loan balance has changed. Press “Work out again” first.');
    const claimIds = found.items.flatMap((i) => i.claims || []);
    if (claimIds.length && await ExpenseClaim.countDocuments({ _id: { $in: claimIds }, status: 'approved' }) !== claimIds.length) return fail(res, 400, 'An expense claim in this payroll has changed. Press “Work out again” first.');
    const run = await PayRun.findOneAndUpdate({ _id: found._id, status: 'draft' }, { status: 'approved', approvedBy: req.user._id }, { new: true });
    if (!run) return fail(res, 400, 'This payroll is already approved');
    await audit(req, 'approve', 'payroll', label(run));
    const people = await Employee.find({ _id: { $in: run.items.map((i) => i.employee) }, user: { $ne: null } }).distinct('user');
    const users = await User.find({ _id: { $in: people }, active: true }).select('email');
    notifyPeople(users, `Your payslip for ${run.month} is ready`, ['It is under My HR.'], '/admin/me').catch((err) => console.error(`Payslip notice failed: ${err.message}`));
    return res.json({ success: true });
};

// @route   POST /api/admin/pay/runs/:id/paid   { date }
const markPaid = async (req, res) => {
    const found = await findRun(req, req.params.id);
    if (!found) return fail(res, 404, 'Not found');
    if (!isDay(req.body?.date)) return fail(res, 400, 'Choose the payment date');
    const run = await PayRun.findOneAndUpdate({ _id: found._id, status: 'approved' }, { status: 'paid', paidOn: req.body.date }, { new: true });
    if (!run) return fail(res, 400, 'Approve the payroll first');
    await ExpenseClaim.updateMany({ _id: { $in: run.items.flatMap((i) => i.claims || []) }, status: 'approved' }, { status: 'paid', paidOn: req.body.date });
    await audit(req, 'pay', 'payroll', label(run));
    return res.json({ success: true });
};

// ---- Loans and advances ----
const presentLoan = (loan, balance) => ({
    _id: loan._id, employee: loan.employee, date: loan.date, currency: loan.currency, startMonth: loan.startMonth, note: loan.note,
    ...fin.major(loan, loan.currency, ['amount', 'instalment']), balance: fin.fromMinor(balance, loan.currency),
});

// @route   GET /api/admin/pay/loans
const listLoans = async (req, res) => {
    const filter = req.payScope === 'all' ? {} : { branch: req.user.branch || new mongoose.Types.ObjectId() };
    const loans = await Loan.find(filter).sort({ date: -1 }).limit(500).populate('employee', 'name code').lean();
    const owed = await loanBalances(loans);
    const employees = await Employee.find({ ...filter, status: { $ne: 'exited' } }).select('name code branch').sort({ name: 1 });
    res.json({ success: true, data: loans.map((l) => presentLoan(l, owed.get(String(l._id)))), employees });
};

// @route   POST /api/admin/pay/loans   { employee, date, amount, instalment, startMonth, note }
const createLoan = async (req, res) => {
    const { employee: id, date, startMonth, note } = req.body || {};
    const employee = oid(id) ? await Employee.findById(id) : null;
    if (!employee || !reaches(req, employee.branch)) return fail(res, 404, 'Employee not found');
    if (req.user.role !== 'super_admin' && String(employee.user || '') === String(req.user._id)) return fail(res, 403, 'Someone else has to record your loan');
    const branch = await Branch.findById(employee.branch);
    const amount = fin.toMinor(req.body.amount, branch.currency);
    const instalment = fin.toMinor(req.body.instalment, branch.currency);
    if (!isDay(date) || !(amount > 0) || !(instalment > 0) || instalment > amount) return fail(res, 400, 'Enter the date, the amount and a monthly instalment no larger than it');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)) return fail(res, 400, 'Choose the first month of recovery');
    await Loan.create({ employee: employee._id, branch: branch._id, date, currency: branch.currency, amount, instalment, startMonth, note });
    await audit(req, 'create', 'loan', { id: employee._id, label: `${employee.code} ${employee.name}` });
    return res.status(201).json({ success: true });
};

// @route   POST /api/admin/pay/loans/:id/repay   { date, amount }
const repayLoan = async (req, res) => {
    const loan = oid(req.params.id) ? await Loan.findById(req.params.id) : null;
    if (!loan || !reaches(req, loan.branch)) return fail(res, 404, 'Not found');
    const amount = fin.toMinor(req.body?.amount, loan.currency);
    const balance = (await loanBalances([loan])).get(String(loan._id));
    if (!isDay(req.body?.date) || !(amount > 0) || amount > balance) return fail(res, 400, 'Enter a date and no more than the balance');
    loan.repaid.push({ date: req.body.date, amount });
    await loan.save();
    await audit(req, 'update', 'loan', { id: loan.employee, label: 'Repayment recorded' });
    return res.json({ success: true });
};

const sendCsv = (res, name, rows) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.csv"`);
    res.send(`﻿${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`);
};

// @route   GET /api/admin/pay/runs/:id/register
const exportRun = async (req, res) => {
    const run = await findRun(req, req.params.id);
    if (!run) return fail(res, 404, 'Not found');
    const items = run.items.map((i) => presentItem(i, run.currency));
    const names = (key) => [...new Set(items.flatMap((i) => i[key].map((l) => l.name)))];
    const [earn, cut, cost] = ['earnings', 'deductions', 'employer'].map(names);
    const value = (item, key, name) => item[key].filter((l) => l.name === name).reduce((t, l) => t + l.amount, 0);
    return sendCsv(res, `payroll-${run.month}`, [
        ['Code', 'Name', 'Paid days', ...earn, 'Gross', ...cut, 'Net', ...cost.map((c) => `Employer ${c}`), 'Currency'],
        ...items.map((i) => [i.code, i.name, i.days, ...earn.map((n) => value(i, 'earnings', n)), i.gross, ...cut.map((n) => value(i, 'deductions', n)), i.net, ...cost.map((n) => value(i, 'employer', n)), run.currency]),
    ]);
};

// Account numbers leave the system here, so it needs approval rights and is recorded.
// @route   GET /api/admin/pay/runs/:id/bank
const bankFile = async (req, res) => {
    const run = await findRun(req, req.params.id);
    if (!run) return fail(res, 404, 'Not found');
    if (run.status === 'draft') return fail(res, 400, 'Approve the payroll first');
    const employees = await Employee.find({ _id: { $in: run.items.map((i) => i.employee) } }).select('private');
    const details = new Map(employees.map((e) => [String(e._id), e.private || {}]));
    const open = (value) => (value ? secrets.decrypt(value) || '' : '');
    await audit(req, 'export', 'bank file', label(run));
    return sendCsv(res, `bank-${run.month}`, [
        ['Code', 'Name', 'Bank', 'Account', 'IFSC/SWIFT', 'Amount', 'Currency'],
        ...run.items.map((i) => {
            const own = details.get(i.employee) || {};
            return [i.code, i.name, open(own.bankName), open(own.bankAccount), open(own.bankCode), fin.fromMinor(i.net, run.currency), run.currency];
        }),
    ]);
};

// ---- Own payslips ----
// @route   GET /api/admin/pay/mine
const myPayslips = async (req, res) => {
    const employee = await Employee.findOne({ user: req.user._id }).select('_id');
    if (!employee) return res.json({ success: true, data: [] });
    const id = String(employee._id);
    const runs = await PayRun.find({ status: { $ne: 'draft' }, 'items.employee': id }).sort({ month: -1 }).limit(36);
    return res.json({
        success: true,
        data: runs.map((run) => ({ _id: run._id, month: run.month, currency: run.currency, status: run.status, ...presentItem(run.items.find((i) => i.employee === id), run.currency) })),
    });
};

module.exports = {
    listLoans, createLoan, repayLoan, getSetup, saveSettings, saveStructure, listRuns, createRun, getRun, recalculate, saveExtras, deleteRun, approveRun, markPaid, exportRun, bankFile, myPayslips };
