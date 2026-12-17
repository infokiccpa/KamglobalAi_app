// Daily reminders: CRM follow-ups that are due, contracts about to end and documents about to expire.
// Each is sent once; changing the date makes it due for a new reminder.
const CrmContract = require('../models/CrmContract');
const CrmLead = require('../models/CrmLead');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Application = require('../models/Application');
const { EmployeeDocument } = require('../models/Hr');
const { addDays } = require('./hr');
const { notifyPeople, hrPeople } = require('./notify');
const { overdueReminders } = require('./customerMail');

const today = () => new Date().toISOString().slice(0, 10);
const person = (id) => User.findOne({ _id: id, active: true }).select('email');

// Marks the record first, so two runs at once cannot both send.
const claim = async (Model, id, field, value) => (await Model.collection.updateOne({ _id: id, [field]: { $ne: value } }, { $set: { [field]: value } })).modifiedCount > 0;

const followups = async () => {
    const end = new Date(`${today()}T23:59:59.999Z`);
    const leads = await CrmLead.find({ deletedAt: null, stage: { $nin: ['Won', 'Lost'] }, owner: { $ne: null }, nextFollowupAt: { $ne: null, $lte: end } })
        .select('companyName owner nextFollowupAt').lean();
    const due = new Map();
    for (const lead of leads) {
        if (!await claim(CrmLead, lead._id, 'followupReminded', lead.nextFollowupAt)) continue;
        due.set(String(lead.owner), [...(due.get(String(lead.owner)) || []), lead.companyName]);
    }
    for (const [owner, names] of due) {
        const user = await person(owner);
        if (!user) continue;
        const shown = names.slice(0, 10).join(', ');
        await notifyPeople([user], `${names.length} follow-up(s) due`, [`${shown}${names.length > 10 ? ` and ${names.length - 10} more` : ''}.`], '/admin/crm/followups');
    }
};

const contracts = async () => {
    const list = await CrmContract.find({ status: 'active' }).lean();
    for (const c of list) {
        if (c.endDate > addDays(today(), c.noticeDays)) continue;
        const lead = await CrmLead.findOne({ _id: c.lead, deletedAt: null }).select('companyName owner').lean();
        const user = lead?.owner && await person(lead.owner);
        if (!user || !await claim(CrmContract, c._id, 'remindedFor', c.endDate)) continue;
        await notifyPeople([user], `Contract ending: ${lead.companyName}`, [`“${c.title}” ends on ${c.endDate}.`], `/admin/crm/leads/${lead._id}`);
    }
};

const documents = async () => {
    const list = await EmployeeDocument.find({ expiresOn: { $gt: '', $lte: addDays(today(), 30) } }).lean();
    for (const doc of list) {
        const employee = await Employee.findOne({ _id: doc.employee, status: { $ne: 'exited' } }).select('name user').lean();
        if (!employee || !await claim(EmployeeDocument, doc._id, 'remindedFor', doc.expiresOn)) continue;
        const title = `Document expiring: ${employee.name}`;
        const lines = [`${doc.title} expires on ${doc.expiresOn}.`];
        await notifyPeople(await hrPeople(), title, lines, `/admin/hr/employees/${employee._id}`);
        const own = employee.user && await person(employee.user);
        if (own) await notifyPeople([own], 'Your document is expiring', lines, '/admin/me');
    }
};

// Someone who has left can no longer sign in from the day after their last day. A Super Admin is never
// switched off by itself.
const closeLogins = async () => {
    const gone = await Employee.find({ status: 'exited', user: { $ne: null }, loginClosed: { $ne: true }, $or: [{ exitedOn: '' }, { exitedOn: { $lt: today() } }] }).select('name user').lean();
    for (const e of gone) {
        if (!await claim(Employee, e._id, 'loginClosed', true)) continue;
        const done = await User.updateOne({ _id: e.user, active: true, role: { $ne: 'super_admin' } }, { active: false });
        if (done.modifiedCount) await notifyPeople(await hrPeople(), `Login closed: ${e.name}`, ['They have left, so their login was switched off.'], '/admin/users');
    }
};

const probation = async () => {
    const list = await Employee.find({ status: 'active', probationStatus: { $ne: 'confirmed' }, probationEnds: { $gt: '', $lte: addDays(today(), 14) } }).select('name probationEnds').lean();
    for (const e of list) {
        if (!await claim(Employee, e._id, 'probationReminded', e.probationEnds)) continue;
        await notifyPeople(await hrPeople(), `Probation ending: ${e.name}`, [`Probation ends on ${e.probationEnds}. Confirm or extend it.`], `/admin/hr/employees/${e._id}`);
    }
};

// An interview that happened a day ago and still has no feedback from someone on its panel.
const interviewFeedback = async () => {
    const before = new Date(Date.now() - 24 * 3600000);
    const list = await Application.find({ interviews: { $elemMatch: { scheduledAt: { $lt: before }, feedbackReminded: { $ne: true }, outcome: { $ne: 'cancelled' }, 'panel.0': { $exists: true } } } })
        .select('firstName lastName interviews');
    for (const a of list) {
        for (const round of a.interviews.filter((i) => i.scheduledAt < before && !i.feedbackReminded && i.outcome !== 'cancelled' && i.panel.length)) {
            const claimed = await Application.updateOne({ _id: a._id, interviews: { $elemMatch: { _id: round._id, feedbackReminded: { $ne: true } } } }, { $set: { 'interviews.$.feedbackReminded': true } });
            if (!claimed.modifiedCount) continue;
            const given = new Set(round.feedback.map((f) => String(f.by)));
            const waiting = await User.find({ _id: { $in: round.panel.filter((id) => !given.has(String(id))) }, active: true }).select('email');
            if (waiting.length) await notifyPeople(waiting, `Feedback pending: ${a.firstName} ${a.lastName}`, ['Please add your interview feedback.'], '/admin/interviews');
        }
    }
};

const runReminders = async () => {
    for (const task of [followups, contracts, documents, overdueReminders, closeLogins, probation, interviewFeedback]) {
        try {
            await task();
        } catch (err) {
            console.error(`Reminder (${task.name}) failed: ${err.message}`);
        }
    }
};

module.exports = { runReminders, closeLogins };
