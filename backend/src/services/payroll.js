// Working out a month's pay. All amounts in and out are smallest currency units.
const Employee = require('../models/Employee');
const { ExpenseClaim } = require('../models/Finance');
const { Attendance, LeaveRequest } = require('../models/Hr');
const { Roster, Overtime, TaxDeclaration } = require('../models/HrPlus');
const { SalaryStructure, PaySettings, Loan, PayRun } = require('../models/Payroll');
const hr = require('./hr');
const fin = require('./finance');

const monthDays = (month) => {
    const first = `${month}-01`;
    const last = hr.addDays(`${hr.addDays(first, 32).slice(0, 7)}-01`, -1);
    return { first, last, days: hr.eachDay(first, last) };
};

// Yearly tax on yearly pay, in smallest units. Slabs are read in order; `upTo` 0 means "everything above".
const yearlyTax = (yearly, tax, minor) => {
    if (!tax?.slabs?.length) return 0;
    const taxable = Math.max(0, yearly - minor(tax.standardDeduction));
    if (tax.rebateUpTo && taxable <= minor(tax.rebateUpTo)) return 0;
    let floor = 0;
    let total = 0;
    for (const slab of tax.slabs) {
        const ceiling = slab.upTo ? minor(slab.upTo) : taxable;
        total += (Math.max(0, Math.min(taxable, ceiling) - floor) * slab.percent) / 100;
        floor = ceiling;
    }
    return Math.round(total * (1 + (tax.cessPercent || 0) / 100));
};

// The salary that applied in a month, or nothing when it starts later.
const structureFor = (structure, month) => {
    if (!structure?.revisions?.length) return structure?.components;
    return structure.revisions.filter((r) => r.from <= month).sort((x, y) => x.from.localeCompare(y.from)).at(-1)?.components;
};

// What is still owed on each loan, counting payroll that has been approved and money paid back by hand.
const loanBalances = async (loans) => {
    const runs = await PayRun.find({ status: { $ne: 'draft' }, 'items.loans.id': { $in: loans.map((l) => String(l._id)) } }).select('items.loans').lean();
    const taken = new Map();
    runs.forEach((r) => r.items.forEach((i) => (i.loans || []).forEach((l) => taken.set(l.id, (taken.get(l.id) || 0) + l.amount))));
    return new Map(loans.map((l) => [String(l._id), l.amount - (taken.get(String(l._id)) || 0) - l.repaid.reduce((t, p) => t + p.amount, 0) - (l.settled || []).reduce((t, p) => t + p.amount, 0)]));
};

// One person's lines from their structure, the days they are paid for, and the branch rules.
const work = ({ components, extras = [], factor, rules, currency, incomeTax, loans = [], overtime = 0, declared = 0 }) => {
    const earnings = components.filter((c) => c.type === 'earning').map((c) => ({ name: c.name, amount: Math.round(c.amount * factor) }));
    const basic = earnings[0]?.amount || 0;
    extras.filter((x) => x.type === 'earning').forEach((x) => earnings.push({ name: x.name, amount: x.amount }));
    if (overtime) earnings.push({ name: 'Overtime', amount: overtime });
    const gross = earnings.reduce((t, e) => t + e.amount, 0);
    const deductions = [...components, ...extras].filter((c) => c.type === 'deduction').map((c) => ({ name: c.name, amount: c.amount }));
    const employer = [];
    const minor = (n) => (n ? fin.toMinor(n, currency) : 0);
    rules.forEach((rule) => {
        if ((rule.grossFrom && gross < minor(rule.grossFrom)) || (rule.grossUpTo && gross > minor(rule.grossUpTo))) return;
        let base = rule.base === 'gross' ? gross : basic;
        if (rule.ceiling) base = Math.min(base, minor(rule.ceiling));
        const amount = Math.round((base * rule.percent) / 100) + minor(rule.fixed);
        if (amount) (rule.payer === 'employer' ? employer : deductions).push({ name: rule.name, amount });
    });
    // Worked out on the regular salary, so a one-off bonus does not count twelve times over.
    const regular = components.filter((c) => c.type === 'earning').reduce((t, c) => t + c.amount, 0);
    const tax = Math.min(gross, Math.round(yearlyTax(Math.max(0, regular * 12 - declared), incomeTax, minor) / 12));
    if (tax) deductions.push({ name: 'Income tax (TDS)', amount: tax });
    loans.forEach((l) => deductions.push({ name: 'Loan recovery', amount: l.amount }));
    const totalDeductions = deductions.reduce((t, d) => t + d.amount, 0);
    return { earnings, deductions, employer, gross, totalDeductions, net: gross - totalDeductions };
};

const settingsFor = async (branch) => (await PaySettings.findOne({ branch: branch._id })) || new PaySettings({ branch: branch._id });

// Every employee of the branch employed during the month who has a salary. `keep` holds earlier extras.
const calculate = async (branch, month, keep = new Map()) => {
    const { first, last, days } = monthDays(month);
    const settings = await settingsFor(branch);
    const employees = await Employee.find({
        branch: branch._id, $or: [{ status: { $ne: 'exited' } }, { exitedOn: { $gte: first } }],
    }).select('name code joinedOn exitedOn designation').sort({ name: 1 });
    const ids = employees.map((e) => e._id);
    const [roster, overtimeRows] = await Promise.all([
        Roster.find({ employee: { $in: ids }, date: { $gte: first, $lte: last } }).lean(),
        Overtime.find({ employee: { $in: ids }, status: 'approved', payout: 'pay', date: { $gte: first, $lte: last } }).lean(),
    ]);
    const start = settings.incomeTax?.fyStartMonth || (branch.currency === 'INR' ? 4 : 1);
    const taxYear = Number(month.slice(0, 4)) - (Number(month.slice(5)) < start ? 1 : 0);
    const declarations = settings.incomeTax?.useDeclarations
        ? await TaxDeclaration.find({ employee: { $in: ids }, year: taxYear, status: 'verified' }).lean() : [];
    const planned = new Map(roster.map((r) => [`${r.employee}:${r.date}`, r.shift ? 'work' : 'off']));
    const [structures, leave, attendance, holidays] = await Promise.all([
        SalaryStructure.find({ employee: { $in: ids } }).lean(),
        LeaveRequest.find({ employee: { $in: ids }, status: 'approved', from: { $lte: last }, to: { $gte: first } }).populate('type', 'paid').lean(),
        Attendance.find({ employee: { $in: ids }, date: { $gte: first, $lte: last } }).lean(),
        hr.holidaySet(branch._id, first, last),
    ]);
    const working = (d) => !branch.weekend.includes(hr.weekday(d)) && !holidays.has(d);
    const counted = settings.divisor === 'working' ? days.filter(working) : days;
    const divisor = settings.divisor === 'working' || settings.divisor === 'calendar' ? counted.length : Number(settings.divisor);
    const today = hr.clock(branch.timezone).day;
    const since = attendance.filter((a) => a.in).map((a) => a.date).sort()[0];
    // Approved claims in the branch currency that nobody has paid yet are paid out with the salary.
    const claimRows = await ExpenseClaim.find({ employee: { $in: ids }, status: 'approved', currency: branch.currency, date: { $lte: last } }).lean();
    const loans = await Loan.find({ employee: { $in: ids }, startMonth: { $lte: month } }).lean();
    const owed = await loanBalances(loans);

    const items = [];
    const skipped = [];
    for (const e of employees) {
        const structure = structures.find((s) => String(s.employee) === String(e._id));
        const employed = (d) => (!e.joinedOn || d >= e.joinedOn) && (!e.exitedOn || d <= e.exitedOn);
        if (!days.some(employed)) continue;
        const components = structureFor(structure, month);
        if (!components?.length) {
            skipped.push(e.name);
            continue;
        }
        const mine = leave.filter((l) => String(l.employee) === String(e._id));
        let unpaid = 0;
        for (const l of mine.filter((x) => x.type && !x.type.paid)) {
            unpaid += await hr.leaveDays(branch, l.from > first ? l.from : first, l.to < last ? l.to : last, l.halfDay);
        }
        if (settings.deductAbsent && since) {
            unpaid += attendance.filter((a) => String(a.employee) === String(e._id) && a.short && a.in && !mine.some((l) => l.from <= a.date && l.to >= a.date)).length / 2;
            unpaid += days.filter((d) => d >= since && d < today && employed(d) && (planned.get(`${e._id}:${d}`) === 'work' || working(d))
                && planned.get(`${e._id}:${d}`) !== 'off'
                && !attendance.some((a) => String(a.employee) === String(e._id) && a.date === d && a.in)
                && !mine.some((l) => l.from <= d && l.to >= d)).length;
        }
        const outside = counted.filter((d) => !employed(d)).length;
        const paidDays = Math.max(0, (outside ? Math.min(divisor, counted.length - outside) : divisor) - unpaid);
        const extras = keep.get(String(e._id)) || [];
        const recovered = loans.filter((l) => String(l.employee) === String(e._id))
            .map((l) => ({ id: String(l._id), amount: Math.max(0, Math.min(l.instalment, owed.get(String(l._id)))) })).filter((l) => l.amount);
        // Hours worked beyond the shift, at the branch's multiplier of the hourly basic rate. Nothing is paid until a multiplier is set.
        const hours = overtimeRows.filter((o) => String(o.employee) === String(e._id)).reduce((t, o) => t + o.hours, 0);
        const hourly = ((components.find((c) => c.type === 'earning')?.amount || 0) / divisor) / (settings.overtime?.hoursPerDay || 8);
        const overtime = settings.overtime?.multiplier ? Math.round(hours * hourly * settings.overtime.multiplier) : 0;
        const declared = declarations.filter((d) => String(d.employee) === String(e._id)).flatMap((d) => d.items).reduce((t, i) => t + i.verifiedAmount, 0);
        const claims = claimRows.filter((c) => String(c.employee) === String(e._id));
        const reimbursed = claims.reduce((t, c) => t + c.amount, 0);
        const slip = {
            employee: String(e._id), code: e.code, name: e.name, designation: e.designation,
            days: paidDays, of: divisor, unpaidDays: unpaid, overtimeHours: hours, extras, loans: recovered,
            ...work({ components, extras, factor: Math.min(1, paidDays / divisor), rules: settings.rules, currency: branch.currency, incomeTax: settings.incomeTax, loans: recovered, overtime, declared: declared ? fin.toMinor(declared, branch.currency) : 0 }),
        };
        if (reimbursed) Object.assign(slip, { claims: claims.map((c) => String(c._id)), reimbursements: claims.map((c) => ({ name: `Expense claim: ${c.category}`, amount: c.amount })), reimbursed, net: slip.net + reimbursed });
        items.push(slip);
    }
    return { items, skipped };
};

// End-of-service amount for completed years, on the last basic pay.
const gratuity = (basic, joinedOn, lastDay, rule) => {
    if (!joinedOn || !lastDay || lastDay < joinedOn) return { years: 0, amount: 0 };
    const years = Math.floor((Date.parse(lastDay) - Date.parse(joinedOn)) / (365.25 * 86400000));
    if (years < rule.minYears) return { years, amount: 0 };
    const first = Math.min(years, rule.tierYears);
    const dayRate = basic / rule.monthDays;
    return { years, amount: Math.round(dayRate * (first * rule.daysFirst + (years - first) * rule.daysAfter)) };
};

module.exports = { monthDays, work, calculate, gratuity, settingsFor, loanBalances, yearlyTax };
