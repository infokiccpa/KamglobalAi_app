// Double-entry books worked out from what is already recorded, so nothing is typed twice and they cannot
// drift from the invoices, bills, claims and payroll. Figures are in the branch currency.
const { FinDocument, Bill, ExpenseClaim, Payment, Journal, AdvanceUse } = require('../models/Finance');
const { PayRun, Loan } = require('../models/Payroll');
const fin = require('./finance');
const { addDays } = require('./hr');

const ACCOUNTS = {
    Bank: 'asset', 'Accounts receivable': 'asset', 'TDS receivable': 'asset', 'Input tax': 'asset', 'Fixed assets': 'asset',
    'Accounts payable': 'liability', 'Output CGST': 'liability', 'Output SGST': 'liability', 'Output IGST': 'liability', 'Output tax': 'liability',
    'Salaries payable': 'liability', 'Payroll deductions payable': 'liability', 'Employee claims payable': 'liability', Loans: 'liability', 'TDS payable': 'liability', 'Employee loans': 'asset', 'Customer advances': 'liability', 'Vendor advances': 'asset',
    Capital: 'equity', 'Opening balances': 'equity',
    Sales: 'income', 'Other income': 'income',
    Salaries: 'expense', 'Employer contributions': 'expense', Depreciation: 'expense', 'Bank charges': 'expense',
};

const ledger = async (branch, to) => {
    const base = branch.currency;
    const entries = [];
    let unconverted = 0;
    // `lines` are [account, amount] with debits positive; a rate converts a foreign document.
    const post = (date, memo, lines, rate = 1) => {
        if (date > to) return;
        const scale = (minor) => fin.toMinor(fin.inBase(Math.abs(minor), rate.from || base, base, rate.value ?? rate), base) * Math.sign(minor);
        const out = lines.filter(([, amount]) => amount).map(([account, amount, type]) => ({
            date, memo, account, type: type || ACCOUNTS[account] || 'expense', amount: rate === 1 ? amount : scale(amount),
        }));
        // Rounding in conversion lands on the first line so every entry still balances.
        const drift = out.reduce((t, l) => t + l.amount, 0);
        if (out.length) out[0].amount -= drift;
        entries.push(...out);
    };
    const rateFor = async (currency, stored, date) => {
        if (currency === base) return 1;
        const value = stored || await fin.rateOn(currency, base, date);
        if (!value) unconverted += 1;
        return value ? { from: currency, value } : null;
    };

    const documents = await FinDocument.find({ branch: branch._id, kind: { $in: ['invoice', 'credit_note'] }, number: { $type: 'string' }, status: { $ne: 'cancelled' } }).lean();
    const rates = new Map();
    for (const d of documents) {
        const rate = await rateFor(d.currency, d.exchangeRate, d.date);
        if (!rate) continue;
        rates.set(String(d._id), rate);
        const sign = d.kind === 'credit_note' ? -1 : 1;
        const simple = d.taxType === 'simple' ? d.taxTotal : 0;
        post(d.date, `${d.number} ${d.buyer?.name || ''}`, [
            ['Accounts receivable', sign * d.total], [d.opening ? 'Opening balances' : 'Sales', -sign * d.subtotal],
            ['Output CGST', -sign * d.cgst], ['Output SGST', -sign * d.sgst], ['Output IGST', -sign * d.igst], ['Output tax', -sign * simple],
        ], rate);
    }
    const bills = await Bill.find({ branch: branch._id, status: 'open' }).populate('vendor', 'name').lean();
    for (const b of bills) {
        const rate = await rateFor(b.currency, b.exchangeRate, b.date);
        if (!rate) continue;
        rates.set(String(b._id), rate);
        post(b.date, `Bill ${b.billNo} ${b.vendor?.name || ''}`, [[`Expense: ${b.category || 'General'}`, b.amount], ['Input tax', b.tax], ['Accounts payable', -b.total]], rate);
    }
    const claims = await ExpenseClaim.find({ branch: branch._id, status: { $in: ['approved', 'paid'] } }).populate('employee', 'name').lean();
    for (const c of claims) {
        const rate = await rateFor(c.currency, null, c.date);
        if (!rate) continue;
        rates.set(String(c._id), rate);
        post(c.date, `Claim by ${c.employee?.name || ''}`, [[`Expense: ${c.category}`, c.amount], ['Employee claims payable', -c.amount]], rate);
    }
    // Money is converted at the rate of what it settles, so no exchange gain or loss is worked out.
    for (const p of await Payment.find({ branch: branch._id, voided: false }).lean()) {
        if (p.party && !p.document && !p.bill) {
            const rate = await rateFor(p.currency, null, p.date);
            if (!rate) continue;
            rates.set(String(p._id), rate);
            if (p.direction === 'in') post(p.date, 'Advance received', [['Bank', p.amount], ['TDS receivable', p.tds], ['Customer advances', -(p.amount + p.tds)]], rate);
            else post(p.date, 'Advance paid', [['Vendor advances', p.amount + p.tds], ['Bank', -p.amount], ['TDS payable', -p.tds]], rate);
            continue;
        }
        const target = String(p.document || p.bill || p.claim);
        const rate = rates.get(target);
        if (!rate) continue;
        if (p.direction === 'in') post(p.date, 'Receipt', [['Bank', p.amount], ['TDS receivable', p.tds], ['Accounts receivable', -(p.amount + p.tds)]], rate);
        else post(p.date, 'Payment', [[p.claim ? 'Employee claims payable' : 'Accounts payable', p.amount + p.tds], ['Bank', -p.amount], ['TDS payable', -p.tds]], rate);
    }
    for (const use of await AdvanceUse.find({ branch: branch._id }).lean()) {
        const rate = rates.get(String(use.advance));
        if (!rate) continue;
        post(use.date, 'Advance set off', use.document ? [['Customer advances', use.amount], ['Accounts receivable', -use.amount]] : [['Accounts payable', use.amount], ['Vendor advances', -use.amount]], rate);
    }
    for (const run of await PayRun.find({ branch: branch._id, status: { $ne: 'draft' } }).lean()) {
        const sum = (pick) => run.items.reduce((t, i) => t + pick(i), 0);
        const [gross, net, employer] = [sum((i) => i.gross), sum((i) => i.net), sum((i) => i.employer.reduce((s, l) => s + l.amount, 0))];
        const end = addDays(`${addDays(`${run.month}-01`, 32).slice(0, 7)}-01`, -1);
        // Salaries paid before the month closes are a cost from the day they are paid.
        const booked = run.status === 'paid' && run.paidOn < end ? run.paidOn : end;
        post(booked, `Payroll ${run.month}`, [['Salaries', gross], ['Employer contributions', employer], ['Salaries payable', -net], ['Payroll deductions payable', -(gross - net + employer)]]);
        // What was held back for loans pays the loan down rather than being owed to anyone.
        const recovered = sum((i) => (i.loans || []).reduce((s, x) => s + x.amount, 0));
        post(booked, `Loan recovery ${run.month}`, [['Payroll deductions payable', recovered], ['Employee loans', -recovered]]);
        if (run.status === 'paid') post(run.paidOn, `Salaries paid ${run.month}`, [['Salaries payable', net], ['Bank', -net]]);
    }
    for (const loan of await Loan.find({ branch: branch._id }).lean()) {
        post(loan.date, 'Loan to employee', [['Employee loans', loan.amount], ['Bank', -loan.amount]]);
        loan.repaid.forEach((r) => post(r.date, 'Loan repaid', [['Bank', r.amount], ['Employee loans', -r.amount]]));
    }
    for (const j of await Journal.find({ branch: branch._id }).lean()) {
        post(j.date, j.memo, j.lines.map((l) => [l.account, l.debit - l.credit, l.type]));
    }
    return { entries, unconverted };
};

// Trial balance and balance sheet up to `to`; profit and loss for the period.
const reports = (entries, from, to, currency) => {
    const sum = (list) => {
        const rows = new Map();
        list.forEach((e) => {
            const row = rows.get(e.account) || { account: e.account, type: e.type, amount: 0 };
            row.amount += e.amount;
            rows.set(e.account, row);
        });
        return [...rows.values()].filter((r) => r.amount).sort((a, b) => a.account.localeCompare(b.account));
    };
    const money = (v) => fin.fromMinor(v, currency);
    const all = sum(entries);
    const trial = all.map((r) => ({ account: r.account, debit: money(Math.max(r.amount, 0)), credit: money(Math.max(-r.amount, 0)) }));
    const period = sum(entries.filter((e) => e.date >= from && e.date <= to));
    const side = (rows, type, sign) => rows.filter((r) => r.type === type).map((r) => ({ account: r.account, amount: money(sign * r.amount) }));
    const total = (rows, type) => rows.filter((r) => r.type === type).reduce((t, r) => t + r.amount, 0);
    const profit = -(total(period, 'income') + total(period, 'expense'));
    const retained = -(total(all, 'income') + total(all, 'expense'));
    return {
        trial,
        profitAndLoss: { income: side(period, 'income', -1), expense: side(period, 'expense', 1), profit: money(profit) },
        balanceSheet: {
            assets: side(all, 'asset', 1), liabilities: side(all, 'liability', -1),
            equity: [...side(all, 'equity', -1), { account: 'Profit to date', amount: money(retained) }],
            totalAssets: money(total(all, 'asset')),
            totalLiabilitiesAndEquity: money(retained - total(all, 'liability') - total(all, 'equity')),
        },
    };
};

module.exports = { ledger, reports, ACCOUNTS };
