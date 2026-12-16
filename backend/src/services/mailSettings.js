// Which automatic emails are on. Mail to people outside the company starts switched off unless it was
// already being sent, so nothing new reaches a customer or candidate without someone turning it on.
const { MailSettings } = require('../models/Email');

const AUTOS = {
    staff_notices: { label: 'Staff: approvals, decisions, assignments, payslips and reminders', group: 'Staff', on: true },
    application_received: { label: 'Candidate: confirmation that the application arrived', group: 'Candidates', on: true },
    interview_invite: { label: 'Candidate: interview invitation when a round is scheduled', group: 'Candidates', on: false },
    application_status: { label: 'Candidate: message when shortlisted, hired or rejected', group: 'Candidates', on: false },
    enquiry_received: { label: 'Visitor: confirmation that the enquiry arrived', group: 'Website', on: true },
    document_issued: { label: 'Customer: quotation, invoice or credit note as soon as it is issued', group: 'Customers', on: false },
    payment_receipt: { label: 'Customer: receipt when a payment is recorded', group: 'Customers', on: false },
    overdue_reminder: { label: 'Customer: reminder for an overdue invoice, once a week', group: 'Customers', on: false },
};

const autoList = async () => {
    const saved = (await MailSettings.findOne({ key: 'mail' }))?.autos;
    return Object.entries(AUTOS).map(([key, a]) => ({ key, label: a.label, group: a.group, on: saved?.get(key) ?? a.on }));
};

const enabled = async (key) => (await MailSettings.findOne({ key: 'mail' }))?.autos?.get(key) ?? AUTOS[key].on;

const saveAutos = async (input) => {
    const set = {};
    Object.keys(AUTOS).forEach((key) => { if (typeof input?.[key] === 'boolean') set[`autos.${key}`] = input[key]; });
    await MailSettings.updateOne({ key: 'mail' }, { $set: set }, { upsert: true });
};

module.exports = { autoList, enabled, saveAutos };
