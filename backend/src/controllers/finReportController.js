// The finance overview and the registers handed to the CA.
const mongoose = require('mongoose');
const { FinDocument, Bill, ExpenseClaim, Payment } = require('../models/Finance');
const { csvCell } = require('../utils/http');
const { isDay } = require('../services/hr');
const fin = require('../services/finance');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const BUCKETS = ['Not due', '1-30 days', '31-60 days', '61-90 days', 'Over 90 days'];
const bucket = (due, today) => {
    const late = Math.floor((Date.parse(today) - Date.parse(due || today)) / 86400000);
    return late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4;
};

// @route   GET /api/admin/fin/overview   (totals are kept per currency and never added together)
const overview = async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const [invoices, bills, claims] = await Promise.all([
        FinDocument.find(fin.branchFilter(req, { kind: { $in: ['invoice', 'credit_note'] }, status: 'issued' })).populate('customer', 'name').lean(),
        Bill.find(fin.branchFilter(req, { status: 'open' })).lean(),
        ExpenseClaim.find(fin.branchFilter(req, { status: { $in: ['pending', 'approved'] } })).lean(),
    ]);
    const currencies = {};
    const of = (currency) => {
        currencies[currency] ||= { currency, invoicedThisMonth: 0, receivable: 0, ageing: BUCKETS.map(() => 0), payable: 0, claimsWaiting: 0, claimsToPay: 0 };
        return currencies[currency];
    };
    const overdue = [];
    invoices.forEach((d) => {
        const row = of(d.currency);
        if (!d.opening && d.date.slice(0, 7) === today.slice(0, 7)) row.invoicedThisMonth += d.kind === 'invoice' ? d.subtotal : -d.subtotal;
        const open = d.kind === 'invoice' ? d.total - d.paid - d.credited : 0;
        if (open <= 0) return;
        const age = bucket(d.dueDate, today);
        row.receivable += open;
        row.ageing[age] += open;
        if (age) overdue.push({ _id: d._id, number: d.number, customer: d.customer?.name, dueDate: d.dueDate, currency: d.currency, outstanding: fin.fromMinor(open, d.currency) });
    });
    bills.forEach((b) => { of(b.currency).payable += b.total - b.paid; });
    claims.forEach((c) => { of(c.currency)[c.status === 'pending' ? 'claimsWaiting' : 'claimsToPay'] += c.amount; });

    const data = Object.values(currencies).map((row) => ({
        currency: row.currency,
        ...fin.major(row, row.currency, ['invoicedThisMonth', 'receivable', 'payable', 'claimsWaiting', 'claimsToPay']),
        ageing: row.ageing.map((v) => fin.fromMinor(v, row.currency)),
    }));
    res.json({ success: true, data: { buckets: BUCKETS, currencies: data, overdue: overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 50) } });
};

const money = (row, key) => fin.fromMinor(row[key], row.currency);

// Each register: which records, in which date range, and one CSV line per record.
const REGISTERS = {
    sales: {
        header: ['Number', 'Date', 'Type', 'Customer', 'Customer tax ID', 'State', 'Country', 'Tax type', 'Currency', 'Taxable', 'CGST', 'SGST', 'IGST', 'Other tax', 'Total', 'Status', 'Exchange rate'],
        load: (filter) => FinDocument.find({ ...filter, kind: { $in: ['invoice', 'credit_note'] }, number: { $type: 'string' }, opening: { $ne: true } }),
        line: (d) => {
            // A cancelled document keeps its place in the series but adds nothing.
            const sign = d.status === 'cancelled' ? 0 : d.kind === 'credit_note' ? -1 : 1;
            const value = (key) => sign * money(d, key);
            return [d.number, d.date, d.kind === 'invoice' ? 'Invoice' : 'Credit note', d.buyer?.name, d.buyer?.taxId, d.buyer?.state, d.buyer?.country, d.taxType, d.currency,
                value('subtotal'), value('cgst'), value('sgst'), value('igst'), d.taxType === 'simple' ? value('taxTotal') : 0, value('total'), d.status, d.exchangeRate || ''];
        },
    },
    receipts: {
        header: ['Date', 'Invoice', 'Customer', 'Currency', 'Received', 'TDS', 'Method', 'Reference'],
        load: (filter) => Payment.find({ ...filter, direction: 'in', voided: false }).populate({ path: 'document', select: 'number buyer' }).populate('party', 'name'),
        line: (p) => [p.date, p.document?.number || 'Advance', p.document?.buyer?.name || p.party?.name, p.currency, money(p, 'amount'), money(p, 'tds'), p.method, p.reference],
    },
    purchases: {
        header: ['Date', 'Vendor', 'Vendor tax ID', 'Bill number', 'Category', 'Currency', 'Taxable', 'Tax', 'Total', 'Paid'],
        load: (filter) => Bill.find({ ...filter, status: 'open' }).populate('vendor', 'name taxId'),
        line: (b) => [b.date, b.vendor?.name, b.vendor?.taxId, b.billNo, b.category, b.currency, money(b, 'amount'), money(b, 'tax'), money(b, 'total'), money(b, 'paid')],
    },
    payments: {
        header: ['Date', 'For', 'Paid to', 'Currency', 'Amount', 'TDS', 'Method', 'Reference'],
        load: (filter) => Payment.find({ ...filter, direction: 'out', voided: false })
            .populate({ path: 'bill', select: 'billNo vendor', populate: { path: 'vendor', select: 'name' } })
            .populate({ path: 'claim', select: 'category employee', populate: { path: 'employee', select: 'name' } }).populate('party', 'name'),
        line: (p) => [p.date, p.bill ? `Bill ${p.bill.billNo}` : p.claim ? `Expense: ${p.claim.category}` : 'Advance', p.bill?.vendor?.name || p.claim?.employee?.name || p.party?.name, p.currency, money(p, 'amount'), money(p, 'tds'), p.method, p.reference],
    },
    expenses: {
        header: ['Date', 'Employee', 'Category', 'Description', 'Currency', 'Amount', 'Status', 'Paid on'],
        load: (filter) => ExpenseClaim.find({ ...filter, status: { $in: ['approved', 'paid'] } }).populate('employee', 'name'),
        line: (c) => [c.date, c.employee?.name, c.category, c.description, c.currency, money(c, 'amount'), c.status, c.paidOn],
    },
};

// @route   GET /api/admin/fin/reports/:name?from=&to=&branch=
const exportRegister = async (req, res) => {
    const register = Object.hasOwn(REGISTERS, req.params.name) ? REGISTERS[req.params.name] : null;
    if (!register) return fail(res, 404, 'Register not found');
    const { from, to, branch } = req.query;
    if (!isDay(from) || !isDay(to) || to < from) return fail(res, 400, 'Choose the dates');
    const filter = { date: { $gte: from, $lte: to } };
    if (mongoose.isValidObjectId(branch)) filter.branch = new mongoose.Types.ObjectId(String(branch));
    // The branch limit is added as a separate condition so it cannot be overridden by the query.
    const rows = await register.load(fin.branchFilter(req, filter)).sort({ date: 1, createdAt: 1 }).limit(20000);
    const lines = [register.header, ...rows.map(register.line)];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.name}-${from}-to-${to}.csv"`);
    // Negative amounts must stay numbers, so only text is run through the formula guard.
    res.send(`﻿${lines.map((line) => line.map((v) => (typeof v === 'number' ? String(v) : csvCell(v))).join(',')).join('\r\n')}`);
};

module.exports = { overview, exportRegister };
