// Statements, ageing, a GST working summary and TDS records. Figures come from the invoices, bills and payments already recorded.
const mongoose = require('mongoose');
const { FinDocument, Bill, Payment, Party, TdsDeposit, Company, ExpenseClaim } = require('../models/Finance');
const Employee = require('../models/Employee');
const { Timesheet } = require('../models/Extras');
const { ledger, reports } = require('../services/ledger');
const { audit } = require('../services/audit');
const { isDay } = require('../services/hr');
const fin = require('../services/finance');
const { csvCell } = require('../utils/http');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const DAY = 86400000;
const gap = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);
const sendCsv = (res, name, rows) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.csv"`);
    res.send(`﻿${rows.map((r) => r.map((v) => (typeof v === 'number' ? String(v) : csvCell(v))).join(',')).join('\r\n')}`);
};

// ---- Statement of one customer or vendor ----
// @route   GET /api/admin/fin/statement?party=&from=&to=
const statement = async (req, res) => {
    const party = oid(req.query.party) ? await Party.findById(req.query.party).lean() : null;
    if (!party) return fail(res, 404, 'Party not found');
    const today = new Date().toISOString().slice(0, 10);
    const from = isDay(req.query.from) ? req.query.from : `${today.slice(0, 4)}-01-01`;
    const to = isDay(req.query.to) ? req.query.to : today;
    const customer = party.kind === 'customer';
    // Positive always means "they owe us" for a customer and "we owe them" for a vendor.
    const lines = [];
    if (customer) {
        const docs = await FinDocument.find(fin.branchFilter(req, { customer: party._id, kind: { $in: ['invoice', 'credit_note'] }, number: { $type: 'string' }, status: { $ne: 'cancelled' } })).lean();
        docs.forEach((d) => lines.push({ date: d.date, currency: d.currency, ref: d.number, text: d.kind === 'invoice' ? (d.opening ? 'Opening balance' : 'Invoice') : 'Credit note', change: (d.kind === 'invoice' ? 1 : -1) * d.total }));
        const payments = await Payment.find(fin.branchFilter(req, { direction: 'in', voided: false, $or: [{ document: { $in: docs.map((d) => d._id) } }, { party: party._id }] })).lean();
        const numbers = new Map(docs.map((d) => [String(d._id), d.number]));
        payments.forEach((p) => {
            lines.push({ date: p.date, currency: p.currency, ref: numbers.get(String(p.document)) || 'Advance', text: `Payment received${p.method ? ` (${p.method})` : ''}`, change: -p.amount });
            if (p.tds) lines.push({ date: p.date, currency: p.currency, ref: numbers.get(String(p.document)) || 'Advance', text: 'Tax deducted at source', change: -p.tds });
        });
    } else {
        const bills = await Bill.find(fin.branchFilter(req, { vendor: party._id, status: 'open' })).lean();
        bills.forEach((b) => lines.push({ date: b.date, currency: b.currency, ref: b.billNo, text: b.total < 0 ? 'Debit note' : 'Bill', change: b.total }));
        const payments = await Payment.find(fin.branchFilter(req, { direction: 'out', voided: false, $or: [{ bill: { $in: bills.map((b) => b._id) } }, { party: party._id }] })).lean();
        const numbers = new Map(bills.map((b) => [String(b._id), b.billNo]));
        payments.forEach((p) => {
            lines.push({ date: p.date, currency: p.currency, ref: numbers.get(String(p.bill)) || 'Advance', text: `Payment made${p.method ? ` (${p.method})` : ''}`, change: -p.amount });
            if (p.tds) lines.push({ date: p.date, currency: p.currency, ref: numbers.get(String(p.bill)) || 'Advance', text: 'Tax deducted at source', change: -p.tds });
        });
    }
    const out = {};
    [...new Set(lines.map((l) => l.currency))].forEach((currency) => {
        const mine = lines.filter((l) => l.currency === currency).sort((a, b) => a.date.localeCompare(b.date));
        const major = (v) => fin.fromMinor(v, currency);
        let running = mine.filter((l) => l.date < from).reduce((t, l) => t + l.change, 0);
        const opening = running;
        const rows = mine.filter((l) => l.date >= from && l.date <= to).map((l) => {
            running += l.change;
            return { date: l.date, ref: l.ref, text: l.text, debit: major(Math.max(l.change, 0)), credit: major(Math.max(-l.change, 0)), balance: major(running) };
        });
        out[currency] = { opening: major(opening), rows, closing: major(running) };
    });
    res.json({ success: true, data: { party: { name: party.name, kind: party.kind, taxId: party.taxId }, from, to, currencies: out } });
};

// ---- Who owes what, by age ----
const BUCKETS = ['Not due', '1-30 days', '31-60 days', '61-90 days', 'Over 90 days'];
const bucketOf = (days) => (days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4);
// @route   GET /api/admin/fin/ageing?kind=customer|vendor&branch=&asOf=
const ageing = async (req, res) => {
    const customer = req.query.kind !== 'vendor';
    const asOf = isDay(req.query.asOf) ? req.query.asOf : new Date().toISOString().slice(0, 10);
    const branch = {};
    if (oid(req.query.branch)) branch.branch = new mongoose.Types.ObjectId(String(req.query.branch));
    // What was still owed on the chosen day: payments and credits made later do not count.
    const settled = async (field, ids) => {
        const taken = new Map();
        (await Payment.find({ [field]: { $in: ids }, voided: false, date: { $lte: asOf } }).lean()).forEach((p) => taken.set(String(p[field]), (taken.get(String(p[field])) || 0) + p.amount + p.tds));
        return taken;
    };
    let open;
    if (customer) {
        const docs = await FinDocument.find(fin.branchFilter(req, { ...branch, kind: 'invoice', status: 'issued', number: { $type: 'string' }, date: { $lte: asOf } })).populate('customer', 'name').lean();
        const paid = await settled('document', docs.map((d) => d._id));
        const credits = new Map();
        (await FinDocument.find({ kind: 'credit_note', status: 'issued', source: { $in: docs.map((d) => d._id) }, date: { $lte: asOf } }).lean()).forEach((c) => credits.set(String(c.source), (credits.get(String(c.source)) || 0) + c.total));
        open = docs.map((d) => ({ party: d.customer?.name || '', partyId: String(d.customer?._id || ''), currency: d.currency, due: d.dueDate || d.date, balance: d.total - (paid.get(String(d._id)) || 0) - (credits.get(String(d._id)) || 0) }));
    } else {
        const bills = await Bill.find(fin.branchFilter(req, { ...branch, status: 'open', date: { $lte: asOf }, debitFor: null })).populate('vendor', 'name').lean();
        const paid = await settled('bill', bills.map((b) => b._id));
        const debits = new Map();
        (await Bill.find({ debitFor: { $in: bills.map((b) => b._id) }, status: 'open', date: { $lte: asOf } }).lean()).forEach((n) => debits.set(String(n.debitFor), (debits.get(String(n.debitFor)) || 0) - n.total));
        open = bills.map((b) => ({ party: b.vendor?.name || '', partyId: String(b.vendor?._id || ''), currency: b.currency, due: b.dueDate || b.date, balance: b.total - (paid.get(String(b._id)) || 0) - (debits.get(String(b._id)) || 0) }));
    }
    const groups = new Map();
    open.filter((o) => o.balance > 0).forEach((o) => {
        const key = `${o.partyId}:${o.currency}`;
        const row = groups.get(key) || { party: o.party, partyId: o.partyId, currency: o.currency, buckets: [0, 0, 0, 0, 0] };
        row.buckets[bucketOf(gap(asOf, o.due))] += o.balance;
        groups.set(key, row);
    });
    const rows = [...groups.values()].sort((a, b) => a.party.localeCompare(b.party));
    const totals = {};
    rows.forEach((r) => {
        const t = totals[r.currency] || [0, 0, 0, 0, 0];
        r.buckets.forEach((v, i) => { t[i] += v; });
        totals[r.currency] = t;
    });
    const major = (list, currency) => list.map((v) => fin.fromMinor(v, currency));
    res.json({ success: true, data: {
        asOf, kind: customer ? 'customer' : 'vendor', buckets: BUCKETS,
        rows: rows.map((r) => ({ ...r, buckets: major(r.buckets, r.currency), total: fin.fromMinor(r.buckets.reduce((t, v) => t + v, 0), r.currency) })),
        totals: Object.entries(totals).map(([currency, list]) => ({ currency, buckets: major(list, currency), total: fin.fromMinor(list.reduce((t, v) => t + v, 0), currency) })),
    } });
};

// ---- GST working summary ----
// @route   GET /api/admin/fin/gst?branch=&from=&to=&section=
const gst = async (req, res) => {
    const branch = await fin.findBranch(req, req.query.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const { from, to, section } = req.query;
    if (!isDay(from) || !isDay(to) || to < from) return fail(res, 400, 'Choose the dates');
    const docs = await FinDocument.find({ branch: branch._id, kind: { $in: ['invoice', 'credit_note'] }, number: { $type: 'string' }, status: { $ne: 'cancelled' }, opening: { $ne: true }, date: { $gte: from, $lte: to } }).sort({ date: 1, number: 1 }).lean();
    const bills = await Bill.find({ branch: branch._id, status: 'open', date: { $gte: from, $lte: to } }).populate('vendor', 'name taxId').sort({ date: 1 }).lean();
    const major = (v, currency) => fin.fromMinor(v, currency);
    const sign = (d) => (d.kind === 'credit_note' ? -1 : 1);
    const same = docs.filter((d) => d.currency === branch.currency);
    const invoiceRow = (d) => ({ number: d.number, date: d.date, type: d.kind === 'invoice' ? 'Invoice' : 'Credit note', customer: d.buyer?.name || '', taxId: d.buyer?.taxId || '', state: d.buyer?.state || '', currency: d.currency, taxable: major(sign(d) * d.subtotal, d.currency), cgst: major(sign(d) * d.cgst, d.currency), sgst: major(sign(d) * d.sgst, d.currency), igst: major(sign(d) * d.igst, d.currency), total: major(sign(d) * d.total, d.currency) });
    const registered = (d) => ['intra', 'inter'].includes(d.taxType);
    // By tax type and rate, from the lines, so a mixed-rate invoice is split correctly.
    const rates = new Map();
    const hsn = new Map();
    docs.forEach((d) => d.lines.forEach((l) => {
        const key = `${d.taxType}:${l.taxRate}:${d.currency}`;
        const row = rates.get(key) || { taxType: d.taxType, rate: l.taxRate, currency: d.currency, taxable: 0, tax: 0 };
        row.taxable += sign(d) * l.amount;
        row.tax += sign(d) * l.tax;
        rates.set(key, row);
        const hk = `${l.hsn || ''}:${d.currency}`;
        const h = hsn.get(hk) || { hsn: l.hsn || '(none)', currency: d.currency, qty: 0, taxable: 0, tax: 0 };
        h.qty += sign(d) * l.qty;
        h.taxable += sign(d) * l.amount;
        h.tax += sign(d) * l.tax;
        hsn.set(hk, h);
    }));
    const sections = {
        b2b: docs.filter((d) => registered(d) && d.buyer?.taxId).map(invoiceRow),
        b2c: docs.filter((d) => registered(d) && !d.buyer?.taxId).map(invoiceRow),
        exports: docs.filter((d) => d.taxType === 'export').map(invoiceRow),
        other: docs.filter((d) => !registered(d) && d.taxType !== 'export').map(invoiceRow),
        rates: [...rates.values()].map((r) => ({ ...r, taxable: major(r.taxable, r.currency), tax: major(r.tax, r.currency) })),
        hsn: [...hsn.values()].map((h) => ({ ...h, taxable: major(h.taxable, h.currency), tax: major(h.tax, h.currency) })),
        purchases: bills.map((b) => ({ date: b.date, vendor: b.vendor?.name || '', taxId: b.vendor?.taxId || '', billNo: b.billNo, currency: b.currency, taxable: major(b.amount, b.currency), tax: major(b.tax, b.currency), total: major(b.total, b.currency), missingId: b.tax > 0 && !b.vendor?.taxId })),
    };
    if (section) {
        if (!Object.hasOwn(sections, section)) return fail(res, 404, 'Section not found');
        const rows = sections[section];
        if (!rows.length) return sendCsv(res, `gst-${section}-${from}-to-${to}`, [['No rows']]);
        return sendCsv(res, `gst-${section}-${from}-to-${to}`, [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]);
    }
    const sum = (list) => list.reduce((t, v) => t + v, 0);
    const output = sum(same.map((d) => sign(d) * (d.cgst + d.sgst + d.igst + (d.taxType === 'simple' ? d.taxTotal : 0))));
    const input = sum(bills.filter((b) => b.currency === branch.currency).map((b) => b.tax));
    return res.json({ success: true, data: {
        currency: branch.currency, from, to, sections,
        summary: { outputTax: major(output, branch.currency), inputTax: major(input, branch.currency), netPayable: major(output - input, branch.currency), otherCurrencyDocuments: docs.length - same.length, billsWithoutVendorId: sections.purchases.filter((p) => p.missingId).length },
    } });
};

// ---- Tax deducted at source ----
// @route   GET /api/admin/fin/tds?branch=&from=&to=&section=
const tds = async (req, res) => {
    const branch = await fin.findBranch(req, req.query.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const { from, to, section } = req.query;
    if (!isDay(from) || !isDay(to) || to < from) return fail(res, 400, 'Choose the dates');
    const major = (v) => fin.fromMinor(v, branch.currency);
    const inRange = { $gte: from, $lte: to };
    const received = await Payment.find({ branch: branch._id, direction: 'in', voided: false, tds: { $gt: 0 }, currency: branch.currency, date: inRange }).populate({ path: 'document', select: 'number buyer' }).sort({ date: 1 }).lean();
    const withheld = await Payment.find({ branch: branch._id, direction: 'out', voided: false, tds: { $gt: 0 }, currency: branch.currency, date: inRange }).populate({ path: 'bill', select: 'billNo vendor', populate: { path: 'vendor', select: 'name taxId' } }).sort({ date: 1 }).lean();
    const deposits = await TdsDeposit.find({ branch: branch._id, date: inRange }).sort({ date: 1 }).lean();
    // Still to deposit: everything ever withheld up to the end day, less everything deposited up to then.
    const [allWithheld, allDeposited] = await Promise.all([
        Payment.aggregate([{ $match: { branch: branch._id, direction: 'out', voided: false, currency: branch.currency, date: { $lte: to } } }, { $group: { _id: null, tds: { $sum: '$tds' } } }]),
        TdsDeposit.aggregate([{ $match: { branch: branch._id, date: { $lte: to } } }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
    ]);
    const sections = {
        deducted: received.map((p) => ({ date: p.date, invoice: p.document?.number || 'Advance', customer: p.document?.buyer?.name || '', customerTaxId: p.document?.buyer?.taxId || '', section: p.tdsSection, tds: major(p.tds), received: major(p.amount) })),
        withheld: withheld.map((p) => ({ date: p.date, bill: p.bill?.billNo || 'Advance', vendor: p.bill?.vendor?.name || '', vendorTaxId: p.bill?.vendor?.taxId || '', section: p.tdsSection, tds: major(p.tds), paid: major(p.amount) })),
        deposits: deposits.map((d) => ({ _id: String(d._id), date: d.date, period: d.period, section: d.section, amount: major(d.amount), challan: d.challan, bsr: d.bsr, note: d.note })),
    };
    if (section) {
        if (!Object.hasOwn(sections, section)) return fail(res, 404, 'Section not found');
        const rows = sections[section].map(({ _id, ...rest }) => rest);
        return sendCsv(res, `tds-${section}-${from}-to-${to}`, rows.length ? [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))] : [['No rows']]);
    }
    const sum = (list, key) => list.reduce((t, r) => t + r[key], 0);
    const pending = (allWithheld[0]?.tds || 0) - (allDeposited[0]?.amount || 0);
    return res.json({ success: true, data: { currency: branch.currency, from, to, sections, summary: { deducted: sum(sections.deducted, 'tds'), withheld: sum(sections.withheld, 'tds'), deposited: sum(sections.deposits, 'amount'), stillToDeposit: major(pending) } } });
};
// @route   POST /api/admin/fin/tds/deposits   { branch, date, amount, section, period, challan, bsr, note }
const addDeposit = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const amount = fin.toMinor(req.body?.amount, branch.currency);
    if (!isDay(req.body?.date) || !amount) return fail(res, 400, 'Enter the date and the amount');
    const locked = fin.lockError(await fin.companyFor(branch), req.body.date);
    if (locked) return fail(res, 400, locked);
    const row = await TdsDeposit.create({ branch: branch._id, date: req.body.date, amount, section: req.body.section, period: req.body.period || '', challan: req.body.challan, bsr: req.body.bsr, note: req.body.note, createdBy: req.user._id });
    await audit(req, 'create', 'TDS deposit', { id: row._id, label: `${branch.currency} ${fin.fromMinor(amount, branch.currency)} on ${row.date}` });
    return res.status(201).json({ success: true, data: { _id: row._id } });
};
// @route   DELETE /api/admin/fin/tds/deposits/:id
const removeDeposit = async (req, res) => {
    const row = oid(req.params.id) ? await TdsDeposit.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!row) return fail(res, 404, 'Not found');
    const locked = fin.lockError(await fin.companyFor(await require('../models/Branch').findById(row.branch)), row.date);
    if (locked) return fail(res, 400, locked);
    await row.deleteOne();
    await audit(req, 'delete', 'TDS deposit', { id: row._id, label: row.date });
    return res.json({ success: true });
};

// ---- Profit by project ----
// @route   GET /api/admin/fin/projects?branch=&from=&to=
const projects = async (req, res) => {
    const branch = await fin.findBranch(req, req.query.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const { from, to } = req.query;
    if (!isDay(from) || !isDay(to) || to < from) return fail(res, 400, 'Choose the dates');
    const range = { $gte: from, $lte: to };
    const docs = await FinDocument.find({ branch: branch._id, kind: { $in: ['invoice', 'credit_note'] }, number: { $type: 'string' }, status: { $ne: 'cancelled' }, opening: { $ne: true }, date: range }).lean();
    const bills = await Bill.find({ branch: branch._id, status: 'open', date: range }).lean();
    const table = new Map();
    const row = (name) => {
        const key = name || '(no project)';
        if (!table.has(key)) table.set(key, { project: key, income: 0, cost: 0, hours: 0 });
        return table.get(key);
    };
    let skipped = 0;
    const toBase = (minor, currency, rate) => {
        if (currency === branch.currency) return minor;
        if (!rate) { skipped += 1; return 0; }
        return fin.toMinor(fin.inBase(Math.abs(minor), currency, branch.currency, rate), branch.currency) * Math.sign(minor);
    };
    docs.forEach((d) => { row(d.project).income += (d.kind === 'credit_note' ? -1 : 1) * toBase(d.subtotal, d.currency, d.exchangeRate); });
    bills.forEach((b) => { row(b.project).cost += toBase(b.amount, b.currency, b.exchangeRate); });
    // Approved hours logged on the project by this branch's staff.
    const staff = await Employee.find({ branch: branch._id }).distinct('_id');
    (await Timesheet.find({ employee: { $in: staff }, status: 'approved', date: range }).select('project hours').lean()).forEach((t) => { row(t.project).hours += t.hours; });
    const major = (v) => fin.fromMinor(v, branch.currency);
    const rows = [...table.values()].sort((a, b) => a.project.localeCompare(b.project)).map((r) => ({ project: r.project, hours: r.hours, income: major(r.income), cost: major(r.cost), profit: major(r.income - r.cost) }));
    res.json({ success: true, data: { currency: branch.currency, from, to, rows, skippedWithoutRate: skipped } });
};

// ---- Closing a year ----
// @route   POST /api/admin/fin/year-end   { branch, through, apply }
const yearEnd = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const through = req.body?.through;
    if (!isDay(through)) return fail(res, 400, 'Choose the last day of the year');
    const company = await fin.companyFor(branch);
    if (company.lockedThrough && through <= company.lockedThrough) return fail(res, 400, `The books are already closed up to ${company.lockedThrough}`);
    if (through > new Date().toISOString().slice(0, 10)) return fail(res, 400, 'The year has not ended yet');
    const problems = [];
    const drafts = await FinDocument.countDocuments({ branch: branch._id, kind: { $in: ['invoice', 'credit_note'] }, status: 'draft', date: { $lte: through } });
    if (drafts) problems.push(`${drafts} draft invoice(s) or credit note(s) dated up to this day: issue or delete them`);
    const waiting = await Bill.countDocuments({ branch: branch._id, status: 'open', approval: 'pending', date: { $lte: through } });
    if (waiting) problems.push(`${waiting} vendor bill(s) still waiting for approval`);
    const claims = await ExpenseClaim.countDocuments({ branch: branch._id, status: 'pending', date: { $lte: through } });
    if (claims) problems.push(`${claims} expense claim(s) not yet decided`);
    const { entries, unconverted } = await ledger(branch, through);
    if (unconverted) problems.push(`${unconverted} foreign amount(s) have no exchange rate: add the rates under Exchange rates`);
    const start = fin.fyStart ? fin.fyStart(through, company.fiscalStartMonth) : `${Number(through.slice(0, 4)) - 1}-${through.slice(5)}`;
    const year = reports(entries, start, through, branch.currency);
    const summary = { profit: year.profitAndLoss.profit, totalAssets: year.balanceSheet.totalAssets, from: start, through };
    if (!req.body?.apply) return res.json({ success: true, data: { problems, summary, closed: false } });
    if (problems.length && !req.body?.force) return fail(res, 400, `Not ready to close: ${problems.join('; ')}`);
    await Company.updateOne({ _id: company._id }, { lockedThrough: through });
    await audit(req, 'close', 'financial year', { id: company._id, label: `${branch.name} through ${through}` });
    return res.json({ success: true, data: { problems, summary, closed: true } });
};

module.exports = { statement, ageing, gst, tds, addDeposit, removeDeposit, projects, yearEnd, sendCsv, gap };
