// The dashboard: one page for everyone. Each block, task and figure appears only with the right to see it.
const Ad = require('../models/Ad');
const Application = require('../models/Application');
const Contact = require('../models/Contact');
const CrmDeal = require('../models/CrmDeal');
const CrmLead = require('../models/CrmLead');
const Employee = require('../models/Employee');
const Job = require('../models/Job');
const Post = require('../models/Post');
const Resource = require('../models/Resource');
const User = require('../models/User');
const { Attendance, EmployeeDocument, Holiday, LeaveRequest, LeaveType } = require('../models/Hr');
const { FinDocument, Bill, ExpenseClaim, Payment } = require('../models/Finance');
const { PayRun } = require('../models/Payroll');
const { Asset, Review, Training, Timesheet, Target } = require('../models/Extras');
const { EmailLog } = require('../models/Email');
const C = require('../config/crm');
const { ACCESS } = require('../permissions');
const { grantFor, visibleOwners } = require('../services/access');
const hr = require('../services/hr');
const fin = require('../services/finance');

const today = () => new Date().toISOString().slice(0, 10);
const round = (n) => Math.round(n * 100) / 100;
const oid = () => new User.base.Types.ObjectId();

// The last few calendar months, oldest first, as "YYYY-MM".
const lastMonths = (count) => {
    const now = new Date();
    return Array.from({ length: count }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1)).toISOString().slice(0, 7));
};
// How many records fall in each of the last `count` weeks, keyed by the week's first day.
const byWeek = async (Model, field, count) => {
    const start = hr.addDays(today(), -(count * 7 - 1));
    const rows = await Model.find({ [field]: { $gte: new Date(`${start}T00:00:00Z`) } }).select(field).lean();
    return Array.from({ length: count }, (_, i) => {
        const from = hr.addDays(start, i * 7);
        const to = hr.addDays(from, 7);
        return { week: from, count: rows.filter((r) => { const day = r[field].toISOString().slice(0, 10); return day >= from && day < to; }).length };
    });
};

// Turns amounts in several currencies into one, remembering those with no rate.
const converter = async (base) => {
    const rates = new Map([[base, 1]]);
    const missing = new Set();
    return {
        missing,
        to: async (value, currency) => {
            if (!rates.has(currency)) rates.set(currency, await fin.rateOn(currency, base, today()));
            const rate = rates.get(currency);
            if (!rate) { if (value) missing.add(currency); return 0; }
            return value * rate;
        },
    };
};

// ---- A person's own work ----
const meBlock = async (employee, branch) => {
    const id = employee._id;
    const day = hr.clock(branch.timezone).day;
    const year = Number(day.slice(0, 4));
    const month = day.slice(0, 7);
    const [attendance, types, leaveWaiting, claims, slip, reviews, training, sheets, assets] = await Promise.all([
        Attendance.findOne({ employee: id, date: day }).lean(),
        LeaveType.find({ branch: branch._id }),
        LeaveRequest.countDocuments({ employee: id, status: 'pending' }),
        ExpenseClaim.countDocuments({ employee: id, status: { $in: ['pending', 'approved'] } }),
        PayRun.findOne({ status: { $ne: 'draft' }, 'items.employee': String(id) }).sort({ month: -1 }).lean(),
        Review.countDocuments({ employee: id, status: 'open' }),
        Training.find({ 'attendees.employee': id, date: { $gte: day } }).sort({ date: 1 }).limit(3).select('title date').lean(),
        Timesheet.find({ employee: id, date: { $gte: `${month}-01` }, status: { $ne: 'rejected' } }).select('hours').lean(),
        Asset.countDocuments({ holder: id }),
    ]);
    const leave = await Promise.all(types.filter((t) => t.paid).map(async (t) => {
        const b = await hr.balance(employee, t, year);
        return { type: t.name, left: b.left, used: b.used, entitled: b.entitled };
    }));
    const item = slip?.items.find((i) => i.employee === String(id));
    return {
        attendance: { in: attendance?.in || '', out: attendance?.out || '' },
        leave, leaveWaiting, claims,
        payslip: item ? { month: slip.month, currency: slip.currency, net: fin.fromMinor(item.net, slip.currency) } : null,
        reviews, training,
        hours: round(sheets.reduce((t, s) => t + s.hours, 0)),
        assets,
    };
};

// ---- People ----
const hrBlock = async (req, branches, grant) => {
    req.hr = grant.actions;
    req.hrScope = grant.scope;
    const employees = await Employee.find({ $and: [await hr.employeeFilter(req), { status: { $ne: 'exited' } }] }).select('name branch department').lean();
    const ids = employees.map((e) => e._id);
    const rows = await Promise.all(branches.map(async (b) => {
        const staff = employees.filter((e) => String(e.branch) === String(b._id));
        const day = hr.clock(b.timezone).day;
        const mine = staff.map((e) => e._id);
        const [here, away, holiday] = await Promise.all([
            Attendance.find({ employee: { $in: mine }, date: day, in: { $ne: '' } }).distinct('employee'),
            LeaveRequest.find({ employee: { $in: mine }, status: 'approved', from: { $lte: day }, to: { $gte: day } }).distinct('employee'),
            Holiday.exists({ branch: b._id, date: day }),
        ]);
        const present = new Set(here.map(String));
        const onLeave = new Set(away.map(String).filter((id) => !present.has(id)));
        const off = Boolean(holiday) || b.weekend.includes(hr.weekday(day));
        const rest = staff.filter((e) => !present.has(String(e._id)) && !onLeave.has(String(e._id)));
        return { branch: b.name, date: day, off, headcount: staff.length, present: present.size, onLeave: onLeave.size, notIn: off ? [] : rest.map((e) => e.name) };
    }));

    const from = hr.addDays(today(), -13);
    const marks = await Attendance.find({ employee: { $in: ids }, date: { $gte: from, $lte: today() }, in: { $ne: '' } }).select('date').lean();
    const attendance = hr.eachDay(from, today()).map((date) => ({ date, present: marks.filter((m) => m.date === date).length }));
    const counts = new Map();
    employees.forEach((e) => counts.set(e.department || 'Not set', (counts.get(e.department || 'Not set') || 0) + 1));
    const soon = hr.addDays(today(), 30);
    const [expiring, openJobs] = await Promise.all([
        grant.actions.includes('sensitive') ? EmployeeDocument.countDocuments({ employee: { $in: ids }, expiresOn: { $gt: '', $lte: soon } }) : null,
        Job.countDocuments({ status: 'published' }),
    ]);
    return {
        ids,
        view: {
            branches: rows, expiring, openJobs, attendance,
            departments: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8),
        },
    };
};

// ---- Money ----
const BUCKETS = ['Not due yet', '1–30 days', '31–60 days', 'Over 60 days'];
const bucket = (due, day) => {
    if (!due || due >= day) return 0;
    const late = Math.round((Date.parse(day) - Date.parse(due)) / 86400000);
    if (late <= 30) return 1;
    return late <= 60 ? 2 : 3;
};

const moneyBlock = async (req, branches, grant) => {
    req.finScope = grant.scope;
    const base = branches[0]?.currency;
    const money = await converter(base);
    const months = lastMonths(6);
    const since = `${months[0]}-01`;
    const [documents, bills, payments, claims] = await Promise.all([
        FinDocument.find(fin.branchFilter(req, { kind: { $in: ['invoice', 'credit_note'] }, status: 'issued' })).lean(),
        Bill.find(fin.branchFilter(req, { status: { $ne: 'cancelled' }, $or: [{ status: 'open' }, { date: { $gte: since } }] })).lean(),
        Payment.find(fin.branchFilter(req, { voided: false, date: { $gte: since } })).lean(),
        ExpenseClaim.find(fin.branchFilter(req, { status: { $in: ['approved', 'paid'] }, date: { $gte: since } })).lean(),
    ]);

    const rows = {};
    const of = (currency) => {
        rows[currency] ||= { currency, invoiced: 0, receivable: 0, payable: 0, salaries: 0 };
        return rows[currency];
    };
    const trend = months.map((month) => ({ month, invoiced: 0, received: 0, paid: 0 }));
    const at = (date) => trend.find((t) => t.month === String(date).slice(0, 7));
    const ageing = BUCKETS.map((name) => ({ name, amount: 0 }));

    for (const d of documents) {
        const signed = d.kind === 'invoice' ? d.subtotal : -d.subtotal;
        if (!d.opening && d.date.slice(0, 7) === months[5]) of(d.currency).invoiced += signed;
        const slot = d.opening ? null : at(d.date);
        if (slot) slot.invoiced += await money.to(fin.fromMinor(signed, d.currency), d.currency);
        const open = d.kind === 'invoice' ? d.total - d.paid - d.credited : 0;
        if (open > 0) {
            of(d.currency).receivable += open;
            ageing[bucket(d.dueDate, today())].amount += await money.to(fin.fromMinor(open, d.currency), d.currency);
        }
    }
    bills.forEach((b) => { if (b.status === 'open') of(b.currency).payable += b.total - b.paid; });
    for (const p of payments) {
        const slot = at(p.date);
        if (slot) slot[p.direction === 'in' ? 'received' : 'paid'] += await money.to(fin.fromMinor(p.amount, p.currency), p.currency);
    }

    const categories = new Map();
    for (const spent of [...bills.filter((b) => b.date >= since), ...claims]) {
        const value = await money.to(fin.fromMinor(spent.total ?? spent.amount, spent.currency), spent.currency);
        categories.set(spent.category || 'Other', (categories.get(spent.category || 'Other') || 0) + value);
    }

    // The latest approved payroll of each branch, including what the company pays on top, and salaries paid by month.
    for (const b of branches) {
        if (grant.scope !== 'all' && String(b._id) !== String(req.user.branch)) continue;
        const runs = await PayRun.find({ branch: b._id, status: { $ne: 'draft' } }).sort({ month: -1 }).limit(12).lean();
        if (runs[0]) of(runs[0].currency).salaries += runs[0].items.reduce((t, i) => t + i.gross + i.employer.reduce((s, l) => s + l.amount, 0), 0);
        for (const run of runs.filter((r) => r.status === 'paid')) {
            const slot = at(run.paidOn);
            if (slot) slot.paid += await money.to(fin.fromMinor(run.items.reduce((t, i) => t + i.net, 0), run.currency), run.currency);
        }
    }

    const keys = ['invoiced', 'receivable', 'payable', 'salaries'];
    const data = Object.values(rows).map((r) => ({ currency: r.currency, ...fin.major(r, r.currency, keys) }));
    const combined = Object.fromEntries(keys.map((k) => [k, 0]));
    for (const row of data) for (const k of keys) combined[k] += await money.to(row[k], row.currency);
    keys.forEach((k) => { combined[k] = round(combined[k]); });

    return {
        rows: data, base, combined, missing: [...money.missing],
        trend: trend.map((t) => ({ month: t.month, invoiced: round(t.invoiced), received: round(t.received), paid: round(t.paid) })),
        ageing: ageing.map((a) => ({ ...a, amount: round(a.amount) })),
        expenses: [...categories].map(([name, amount]) => ({ name, amount: round(amount) })).sort((a, b) => b.amount - a.amount).slice(0, 6),
    };
};

// ---- Sales ----
const salesBlock = async (req, grant, base) => {
    const owners = await visibleOwners(req.user, grant.scope);
    const mine = owners ? { owner: { $in: owners } } : {};
    const months = lastMonths(6);
    const [leads, deals, targets] = await Promise.all([
        CrmLead.find({ deletedAt: null, ...mine }).select('stage currency contractValue source nextFollowupAt').lean(),
        CrmDeal.find({ ...mine, status: { $ne: 'cancelled' }, createdAt: { $gte: new Date(`${months[0]}-01T00:00:00Z`) } }).select('currency contractValue createdAt').lean(),
        Target.find({ month: months[5], ...(owners && { user: { $in: owners } }) }).lean(),
    ]);
    const money = await converter(base);
    const rows = {};
    const sources = new Map();
    let overdue = 0;
    for (const l of leads) {
        sources.set(l.source || 'Others', (sources.get(l.source || 'Others') || 0) + 1);
        if (l.nextFollowupAt && l.nextFollowupAt < new Date() && !['Won', 'Lost'].includes(l.stage)) overdue += 1;
        if (l.stage === 'Lost') continue;
        rows[l.currency] ||= { currency: l.currency, open: 0, openValue: 0, won: 0, wonValue: 0 };
        const key = l.stage === 'Won' ? 'won' : 'open';
        rows[l.currency][key] += 1;
        rows[l.currency][`${key}Value`] += l.contractValue || 0;
    }
    const wonByMonth = months.map((month) => ({ month, value: 0, deals: 0 }));
    for (const d of deals) {
        const slot = wonByMonth.find((m) => m.month === d.createdAt.toISOString().slice(0, 7));
        if (!slot) continue;
        slot.deals += 1;
        slot.value += await money.to(d.contractValue, d.currency);
    }
    let target = 0;
    for (const t of targets) target += await money.to(t.amount, t.currency);
    return {
        rows: Object.values(rows),
        total: leads.length, overdue, base,
        stages: C.STAGES.map((stage) => ({ stage, count: leads.filter((l) => l.stage === stage).length })),
        sources: [...sources].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 6),
        wonByMonth: wonByMonth.map((m) => ({ ...m, value: round(m.value) })),
        target: round(target),
        missing: [...money.missing],
    };
};

// ---- Website: recruitment, enquiries and content ----
const recruitBlock = async () => {
    const [byStatus, weekly, openJobs, draftJobs] = await Promise.all([
        Application.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
        byWeek(Application, 'appliedAt', 8),
        Job.countDocuments({ status: 'published' }),
        Job.countDocuments({ status: 'draft' }),
    ]);
    const recent = await Application.find().sort({ appliedAt: -1 }).limit(5).select('firstName lastName position status appliedAt');
    return { byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.total])), weekly, openJobs, draftJobs, recent };
};

const websiteBlock = async (access) => {
    const out = {};
    if (access.enquiries !== 'none') {
        const [weekly, fresh] = await Promise.all([byWeek(Contact, 'createdAt', 8), Contact.countDocuments({ status: 'new' })]);
        out.enquiries = { weekly, new: fresh };
    }
    if (access.resources === 'write') {
        const [resources, articles, ads] = await Promise.all([Resource.countDocuments(), Post.countDocuments(), Ad.countDocuments()]);
        out.content = { resources, articles, ads };
    }
    return out;
};

// ---- What is waiting for this person ----
const taskList = async (req, { grants, access, ids }) => {
    const { crm, hrm, money, pay } = grants;
    const tasks = [];
    const add = async (label, to, query) => {
        const count = await query;
        if (count) tasks.push({ label, to, count });
    };
    const notMine = { $ne: (await Employee.findOne({ user: req.user._id }).select('_id'))?._id || oid() };
    if (hrm.actions.includes('approve') && ids) {
        const others = { $in: ids, ...notMine };
        await add('Leave requests to decide', '/admin/hr/approvals', LeaveRequest.countDocuments({ employee: others, status: 'pending' }));
        await add('Attendance corrections', '/admin/hr/approvals', Attendance.countDocuments({ employee: others, request: { $ne: null } }));
        await add('Timesheet entries to approve', '/admin/timesheets', Timesheet.countDocuments({ employee: others, status: 'pending' }));
        await add('Reviews waiting for your rating', '/admin/reviews', Review.countDocuments({ employee: others, status: 'self_done' }));
    }
    if (money.actions.includes('view')) {
        req.finScope = money.scope;
        if (money.actions.includes('approve')) {
            await add('Draft invoices and quotes to issue', '/admin/fin/documents', FinDocument.countDocuments(fin.branchFilter(req, { status: 'draft' })));
        }
        await add('Expense claims awaiting approval', '/admin/fin/claims', ExpenseClaim.countDocuments(fin.branchFilter(req, { status: 'pending' })));
        await add('Overdue invoices', '/admin/fin', FinDocument.countDocuments(fin.branchFilter(req, { kind: 'invoice', status: 'issued', dueDate: { $gt: '', $lt: today() }, $expr: { $gt: ['$total', { $add: ['$paid', '$credited'] }] } })));
    }
    if (pay.actions.includes('approve')) {
        await add('Payroll drafts to approve', '/admin/pay', PayRun.countDocuments({ status: 'draft', ...(pay.scope !== 'all' && { branch: req.user.branch || oid() }) }));
    }
    if (crm.actions.includes('view')) {
        const owners = await visibleOwners(req.user, crm.scope);
        await add('Follow-ups overdue', '/admin/crm/followups?when=overdue', CrmLead.countDocuments({ deletedAt: null, stage: { $nin: ['Won', 'Lost'] }, nextFollowupAt: { $ne: null, $lt: new Date() }, ...(owners && { owner: { $in: owners } }) }));
    }
    if (access.enquiries === 'write') await add('New website enquiries', '/admin/enquiries?status=new', Contact.countDocuments({ status: 'new' }));
    if (access.applications === 'write') await add('New job applications', '/admin/applications?status=pending', Application.countDocuments({ status: 'pending' }));
    return tasks;
};

// @route   GET /api/admin/core/dashboard
const dashboard = async (req, res) => {
    const branches = await hr.allBranches();
    const [hrm, money, crm, pay] = await Promise.all(['hrm', 'fin', 'crm', 'pay'].map((m) => grantFor(req.user.role, m)));
    const access = ACCESS[req.user.role] || { jobs: 'none', applications: 'none', enquiries: 'none', resources: 'none' };
    const employee = await Employee.findOne({ user: req.user._id, status: { $ne: 'exited' } });
    const own = employee && branches.find((b) => String(b._id) === String(employee.branch));
    const data = {};
    const people = hrm.actions.includes('view') ? await hrBlock(req, branches, hrm) : null;

    const [me, moneyData, sales, recruit, website] = await Promise.all([
        own ? meBlock(employee, own) : null,
        money.actions.includes('view') ? moneyBlock(req, branches, money) : null,
        crm.actions.includes('view') ? salesBlock(req, crm, branches[0]?.currency) : null,
        access.applications !== 'none' ? recruitBlock() : null,
        websiteBlock(access),
    ]);
    if (me) data.me = me;
    if (people) data.hr = people.view;
    if (moneyData) data.money = moneyData;
    if (sales) data.sales = sales;
    if (recruit) data.recruit = recruit;
    Object.assign(data, website);
    data.tasks = await taskList(req, { grants: { crm, hrm, money, pay }, access, ids: people?.ids });

    if (req.user.role === 'super_admin') {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const [users, failed, sent] = await Promise.all([
            User.countDocuments({ active: true }),
            EmailLog.countDocuments({ createdAt: { $gte: weekAgo }, status: { $ne: 'sent' } }),
            EmailLog.countDocuments({ createdAt: { $gte: weekAgo }, status: 'sent' }),
        ]);
        data.system = { users, failed, sent };
    }
    res.json({ success: true, data });
};

module.exports = { dashboard };
