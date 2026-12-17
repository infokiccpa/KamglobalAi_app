// Statements for the CA and for filing: what each rule withheld, and a year's pay and tax for one person.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { PayRun } = require('../models/Payroll');
const { audit } = require('../services/audit');
const { grantFor } = require('../services/access');
const fin = require('../services/finance');
const secrets = require('../services/secrets');
const { settingsFor } = require('../services/payroll');
const { csvCell } = require('../utils/http');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const reaches = (req, branchId) => req.payScope === 'all' || String(branchId) === String(req.user.branch);
const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m));
const sum = (list, name) => (list || []).filter((l) => l.name === name).reduce((t, l) => t + l.amount, 0);

const fyRange = (year, startMonth) => {
    const months = [];
    for (let i = 0; i < 12; i += 1) {
        const index = startMonth - 1 + i;
        months.push(`${year + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`);
    }
    return months;
};

// @route   GET /api/admin/pay/statutory?branch=&from=&to=&name=&format=csv
const statutory = async (req, res) => {
    const branch = oid(req.query.branch) && reaches(req, req.query.branch) ? await Branch.findById(req.query.branch) : null;
    if (!branch) return fail(res, 404, 'Branch not found');
    const { from, to, name = '' } = req.query;
    if (!isMonth(from) || !isMonth(to) || to < from) return fail(res, 400, 'Choose the months');
    const runs = await PayRun.find({ branch: branch._id, status: { $in: ['approved', 'paid'] }, month: { $gte: from, $lte: to } }).sort({ month: 1 }).lean();
    const names = [...new Set(runs.flatMap((r) => r.items.flatMap((i) => [...(i.deductions || []), ...(i.employer || [])].map((l) => l.name))))].sort();
    if (!name) return res.json({ success: true, data: { names, months: runs.map((r) => r.month), currency: branch.currency, rows: [] } });

    const people = new Map();
    runs.forEach((run) => run.items.forEach((i) => {
        const employee = sum(i.deductions, name);
        const employer = sum(i.employer, name);
        if (!employee && !employer) return;
        const row = people.get(i.employee) || { employee: i.employee, code: i.code, name: i.name, months: 0, gross: 0, employeeShare: 0, employerShare: 0 };
        Object.assign(row, { months: row.months + 1, gross: row.gross + i.gross, employeeShare: row.employeeShare + employee, employerShare: row.employerShare + employer });
        people.set(i.employee, row);
    }));
    // Identity numbers are shown only to people who may see sensitive HR records, and the export is logged.
    const mayId = (await grantFor(req.user.role, 'hrm')).actions.includes('sensitive');
    const ids = new Map();
    if (mayId) {
        (await Employee.find({ _id: { $in: [...people.keys()] } }).select('private').lean()).forEach((e) => {
            const field = branch.currency === 'INR' ? 'panNumber' : 'civilId';
            ids.set(String(e._id), e.private?.[field] ? secrets.decrypt(e.private[field]) || '' : '');
        });
    }
    const minor = (n) => fin.fromMinor(n, branch.currency);
    const rows = [...people.values()].sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({
        ...r, idNumber: ids.get(r.employee) || '', gross: minor(r.gross), employeeShare: minor(r.employeeShare), employerShare: minor(r.employerShare), total: minor(r.employeeShare + r.employerShare),
    }));
    const totals = rows.reduce((t, r) => ({ employeeShare: t.employeeShare + r.employeeShare, employerShare: t.employerShare + r.employerShare, total: t.total + r.total }), { employeeShare: 0, employerShare: 0, total: 0 });
    await audit(req, 'export', 'statutory statement', { label: `${branch.name} ${name} ${from} to ${to}` });
    const data = { names, months: runs.map((r) => r.month), currency: branch.currency, idLabel: branch.currency === 'INR' ? 'PAN' : 'Civil ID', mayId, rows, totals };
    if (req.query.format !== 'csv') return res.json({ success: true, data });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${String(name).replace(/[^\w-]+/g, '-')}-${from}-to-${to}.csv"`);
    const head = ['Code', 'Name', data.idLabel, 'Months', 'Gross pay', 'Employee share', 'Employer share', 'Total', 'Currency'];
    return res.send(`﻿${[head, ...rows.map((r) => [r.code, r.name, r.idNumber, r.months, r.gross, r.employeeShare, r.employerShare, r.total, branch.currency]), ['', 'Total', '', '', '', totals.employeeShare, totals.employerShare, totals.total, branch.currency]].map((r) => r.map(csvCell).join(',')).join('\r\n')}`);
};

// One person's year from the approved runs, with the tax withheld. For the employee, or for pay staff for someone in reach.
const yearFor = async (employee, branch, year) => {
    const settings = await settingsFor(branch);
    const start = settings.incomeTax?.fyStartMonth || (branch.currency === 'INR' ? 4 : 1);
    const months = fyRange(year, start);
    const runs = await PayRun.find({ branch: branch._id, status: { $in: ['approved', 'paid'] }, month: { $in: months }, 'items.employee': String(employee._id) }).sort({ month: 1 }).lean();
    const lines = { earnings: new Map(), deductions: new Map() };
    let gross = 0;
    let net = 0;
    runs.forEach((run) => {
        const item = run.items.find((i) => i.employee === String(employee._id));
        gross += item.gross;
        net += item.net;
        ['earnings', 'deductions'].forEach((key) => item[key].forEach((l) => lines[key].set(l.name, (lines[key].get(l.name) || 0) + l.amount)));
    });
    const minor = (n) => fin.fromMinor(n, branch.currency);
    const list = (map) => [...map].map(([name, amount]) => ({ name, amount: minor(amount) }));
    return { year, from: months[0], to: months[11], months: runs.map((r) => r.month), currency: branch.currency, employee: { name: employee.name, code: employee.code }, earnings: list(lines.earnings), deductions: list(lines.deductions), gross: minor(gross), net: minor(net), tds: minor(lines.deductions.get('Income tax (TDS)') || 0) };
};

// @route   GET /api/admin/pay/annual?employee=&year=
const annual = async (req, res) => {
    const year = Number(req.query.year) || new Date().getUTCFullYear();
    const employee = oid(req.query.employee) ? await Employee.findById(req.query.employee) : null;
    const branch = employee && reaches(req, employee.branch) ? await Branch.findById(employee.branch) : null;
    if (!branch) return fail(res, 404, 'Employee not found');
    await audit(req, 'view', 'annual pay statement', { id: employee._id, label: `${employee.code} ${employee.name} ${year}` });
    return res.json({ success: true, data: await yearFor(employee, branch, year) });
};
// @route   GET /api/admin/pay/mine/annual?year=
const myAnnual = async (req, res) => {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) return fail(res, 404, 'No employee record');
    return res.json({ success: true, data: await yearFor(employee, await Branch.findById(employee.branch), Number(req.query.year) || new Date().getUTCFullYear()) });
};

module.exports = { statutory, annual, myAnnual, fyRange };
