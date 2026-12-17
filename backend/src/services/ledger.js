// Double-entry books worked out from what is already recorded, so nothing is typed twice and they cannot
// drift from the invoices, bills, claims and payroll. Figures are in the branch currency.
const { FinDocument, Bill, ExpenseClaim, Payment, Journal, AdvanceUse, TdsDeposit, FixedAsset } = require('../models/Finance');
const { schedule, accumulated } = require('./depreciation');
const { PayRun, Loan } = require('../models/Payroll');
const { Exit } = require('../models/Extras');
const fin = require('./finance');
const { addDays } = require('./hr');

const ACCOUNTS = {
    Bank: 'asset', 'Accounts receivable': 'asset', 'TDS receivable': 'asset', 'Input tax': 'asset', 'Fixed assets': 'asset',
    'Accounts payable': 'liability', 'Output CGST': 'liability', 'Output SGST': 'liability', 'Output IGST': 'liability', 'Output tax': 'liability',
    'Salaries payable': 'liability', 'Payroll deductions payable': 'liability', 'Employee claims payable': 'liability', Loans: 'liability', 'TDS payable': 'liability', 'Employee loans': 'asset', 'Customer advances': 'liability', 'Vendor advances': 'asset',
    'Accumulated depreciation': 'asset', 'Exchange gain or loss': 'income',
    Capital: 'equity', 'Opening balances': 'equity',
    Sales: 'income', 'Other income': 'income',
    Salaries: 'expense', 'Employer contributions': 'expense', Depreciation: 'expense', 'Bank charges': 'expense',
};

const ledger = async (branch, to) => {
    const base = branch.currency;
    const fxOn = Boolean((await fin.companyFor(branch)).fxGainLoss);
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
        // With the switch on, money is worth what the rate was the day it moved; the difference from the rate of the bill or invoice is the exchange gain or loss.
        const todayRate = fxOn && rate !== 1 && p.date <= to ? await fin.rateOn(p.currency, base, p.date) : null;
        if (todayRate && todayRate !== rate.value) {
            const conv = (minor, r) => Math.sign(minor) * fin.toMinor(fin.inBase(Math.abs(minor), p.currency, base, r), base);
            const [bank, cut, settled] = [conv(p.amount, todayRate), conv(p.tds, todayRate), conv(p.amount + p.tds, rate.value)];
            {
                if (p.direction === 'in') {
                    const diff = settled - bank - cut;
                    entries.push(...[['Bank', bank], ['TDS receivable', cut], ['Accounts receivable', -settled], ['Exchange gain or loss', diff]].filter(([, a]) => a).map(([account, amount]) => ({ date: p.date, memo: 'Receipt', account, type: ACCOUNTS[account], amount })));
                } else {
                    const diff = bank + cut - settled;
                    entries.push(...[[p.claim ? 'Employee claims payable' : 'Accounts payable', settled], ['Bank', -bank], ['TDS payable', -cut], ['Exchange gain or loss', diff]].filter(([, a]) => a).map(([account, amount]) => ({ date: p.date, memo: 'Payment', account, type: ACCOUNTS[account], amount })));
                }
            }
            continue;
        }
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
        // Claims paid with the salary were already booked as owed to the employee; they now sit in the net pay.
        const reimbursed = sum((i) => i.reimbursed || 0);
        post(booked, `Payroll ${run.month}`, [['Salaries', gross], ['Employer contributions', employer], ['Employee claims payable', reimbursed], ['Salaries payable', -net], ['Payroll deductions payable', -(gross - (net - reimbursed) + employer)]]);
        // What was held back for loans pays the loan down rather than being owed to anyone.
        const recovered = sum((i) => (i.loans || []).reduce((s, x) => s + x.amount, 0));
        post(booked, `Loan recovery ${run.month}`, [['Payroll deductions payable', recovered], ['Employee loans', -recovered]]);
        if (run.status === 'paid') post(run.paidOn, `Salaries paid ${run.month}`, [['Salaries payable', net], ['Bank', -net]]);
    }
    for (const loan of await Loan.find({ branch: branch._id }).lean()) {
        post(loan.date, 'Loan to employee', [['Employee loans', loan.amount], ['Bank', -loan.amount]]);
        loan.repaid.forEach((r) => post(r.date, 'Loan repaid', [['Bank', r.amount], ['Employee loans', -r.amount]]));
        (loan.settled || []).forEach((r) => post(r.date, 'Loan cleared in final settlement', [['Salaries payable', r.amount], ['Employee loans', -r.amount]]));
    }
    for (const d of await TdsDeposit.find({ branch: branch._id }).lean()) post(d.date, `TDS deposited${d.challan ? ` (challan ${d.challan})` : ''}`, [['TDS payable', d.amount], ['Bank', -d.amount]]);
    for (const a of await FixedAsset.find({ branch: branch._id }).lean()) {
        if (a.costBooked === 'opening') post(a.purchaseDate, `Asset ${a.tag} brought in`, [['Fixed assets', a.cost], ['Opening balances', -a.cost]]);
        schedule(a, to).forEach((r) => post(r.date, `Depreciation ${a.tag} ${r.month}`, [['Depreciation', r.amount], ['Accumulated depreciation', -r.amount]]));
        // Sale: the cost and the depreciation so far come off, the money comes in, and the difference is a gain or loss.
        if (a.status === 'disposed' && a.costBooked !== 'none') {
            const dep = accumulated(a, to);
            post(a.disposedOn, `Asset ${a.tag} disposed`, [['Bank', a.proceeds], ['Accumulated depreciation', dep], ['Fixed assets', -a.cost], ['Other income', a.cost - dep - a.proceeds]]);
        }
    }
    // Final settlement of someone who has left: what is owed to them is a salary cost; recoveries (other than loans,
    // which clear the loan itself) reduce it. It is paid on the day entered by HR.
    for (const x of await Exit.find({ status: 'closed' }).populate('employee', 'branch').lean()) {
        if (String(x.employee?.branch) !== String(branch._id)) continue;
        const plus = x.settlement.reduce((t, l) => t + Math.max(l.amount, 0), 0);
        const minus = x.settlement.reduce((t, l) => t + Math.max(-l.amount, 0), 0);
        const loans = (await Loan.find({ employee: x.employee._id }).lean()).reduce((t, l) => t + (l.settled || []).reduce((s, p) => s + p.amount, 0), 0);
        post(x.lastDay, 'Final settlement', [['Salaries', plus - (minus - loans)], ['Salaries payable', -(plus - minus + loans)]]);
        if (x.paidOn && plus - minus > 0) post(x.paidOn, 'Final settlement paid', [['Salaries payable', plus - minus], ['Bank', -(plus - minus)]]);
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
