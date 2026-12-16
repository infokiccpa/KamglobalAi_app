// Writing to a person from their record, the automatic-email switches and the log of what was sent.
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Contact = require('../models/Contact');
const CrmActivity = require('../models/CrmActivity');
const CrmLead = require('../models/CrmLead');
const Employee = require('../models/Employee');
const { Party } = require('../models/Finance');
const { EmailLog } = require('../models/Email');
const { ACCESS } = require('../permissions');
const { grantFor, visibleOwners } = require('../services/access');
const { employeeFilter } = require('../services/hr');
const { autoList, saveAutos } = require('../services/mailSettings');
const { audit } = require('../services/audit');
const { escapeHtml } = require('../utils/http');
const { mailReady, sendToCustomer, uniqueEmails } = require('../utils/mailer');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const fullName = (a) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ');

// Each kind of record: who may write from it, which addresses it holds, and what to note afterwards.
// The address always comes from the record, so this cannot be used to mail just anyone.
const TYPES = {
    lead: async (req, id) => {
        const grant = await grantFor(req.user.role, 'crm');
        if (!grant.actions.includes('edit')) return null;
        const owners = await visibleOwners(req.user, grant.scope);
        const lead = await CrmLead.findOne({ _id: id, deletedAt: null, ...(owners && { owner: { $in: owners } }) });
        return lead && {
            label: lead.companyName,
            people: [{ email: lead.email, name: lead.contactPerson }, ...lead.contacts],
            after: (subject) => CrmActivity.create({ lead: lead._id, type: 'email', text: `Email sent: ${subject}`, by: req.user._id, byName: req.user.name }),
        };
    },
    enquiry: async (req, id) => {
        if (ACCESS[req.user.role]?.enquiries !== 'write') return null;
        const item = await Contact.findById(id);
        return item && { label: item.name, people: [{ email: item.email, name: item.name }], after: () => Contact.updateOne({ _id: item._id }, { status: 'replied' }) };
    },
    application: async (req, id) => {
        if (ACCESS[req.user.role]?.applications !== 'write') return null;
        const item = await Application.findById(id);
        return item && {
            label: fullName(item),
            people: [{ email: item.email, name: fullName(item) }],
            after: (subject) => Application.updateOne({ _id: item._id }, { $push: { notes: { text: `Email sent: ${subject}`, by: req.user._id, byName: req.user.name } } }),
        };
    },
    employee: async (req, id) => {
        const grant = await grantFor(req.user.role, 'hrm');
        if (!grant.actions.includes('edit')) return null;
        const filter = await employeeFilter({ user: req.user, hr: grant.actions, hrScope: grant.scope });
        const item = await Employee.findOne({ $and: [{ _id: id }, filter] }).populate('user', 'email');
        return item && { label: item.name, people: [{ email: item.workEmail || item.user?.email, name: item.name }, { email: item.personalEmail, name: `${item.name} (personal)` }] };
    },
    party: async (req, id) => {
        const grant = await grantFor(req.user.role, 'fin');
        if (!grant.actions.includes('edit')) return null;
        const item = await Party.findById(id);
        return item && { label: item.name, people: [{ email: item.email, name: item.name }] };
    },
};

const find = async (req, type, id) => {
    if (!Object.hasOwn(TYPES, type) || !mongoose.isValidObjectId(id)) return null;
    const record = await TYPES[type](req, id);
    if (!record) return null;
    const addresses = uniqueEmails(record.people.map((p) => p.email))
        .map((email) => ({ email, name: record.people.find((p) => String(p.email || '').trim().toLowerCase() === email)?.name || '' }));
    return { ...record, addresses };
};

// @route   GET /api/admin/core/email?type=&id=
const compose = async (req, res) => {
    const record = await find(req, String(req.query.type), req.query.id);
    if (!record) return fail(res, 404, 'Not found');
    const history = await EmailLog.find({ refType: req.query.type, refId: req.query.id }).sort({ createdAt: -1 }).limit(50).select('-refType -refId');
    return res.json({ success: true, data: { ready: mailReady(), label: record.label, addresses: record.addresses, history } });
};

// @route   POST /api/admin/core/email   { type, id, to, subject, message } and an optional file
const send = async (req, res) => {
    const { type, id } = req.body || {};
    const to = String(req.body?.to || '').toLowerCase();
    const subject = String(req.body?.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
    const message = String(req.body?.message || '').trim().slice(0, 8000);
    const record = await find(req, String(type), id);
    if (!record) return fail(res, 404, 'Not found');
    if (!record.addresses.some((a) => a.email === to)) return fail(res, 400, 'Choose an address from this record');
    if (!subject || !message) return fail(res, 400, 'Write a subject and a message');
    if (!mailReady()) return fail(res, 503, 'Email is not set up on the server');

    const html = `<p>${escapeHtml(message).replace(/\n/g, '<br>')}</p><p>${escapeHtml(req.user.name)}<br>KAM Global AI</p>`;
    const attachments = req.file ? [{ filename: req.file.originalname, content: req.file.buffer }] : undefined;
    const meta = { refType: type, refId: id, auto: false, byName: req.user.name, body: message, attachment: req.file?.originalname || '' };
    try {
        // Replies go to the person who wrote, not to the shared mailbox.
        await sendToCustomer(to, subject, html, req.user.email, meta, attachments);
    } catch (err) {
        console.error(`Email failed: ${err.message}`);
        return fail(res, 502, 'The mail server did not accept the message. Try again later.');
    }
    await record.after?.(subject);
    await audit(req, 'email', type, { id, label: `${record.label}: ${subject}` });
    return res.json({ success: true });
};

// @route   GET /api/admin/core/email/log?page=&status=   (Super Admin)
const log = async (req, res) => {
    const filter = ['sent', 'failed', 'skipped'].includes(req.query.status) ? { status: req.query.status } : {};
    const page = Math.max(1, Number(req.query.page) || 1);
    const [total, data] = await Promise.all([
        EmailLog.countDocuments(filter),
        EmailLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).select('-body -refType -refId'),
    ]);
    res.json({ success: true, data, page, pages: Math.max(1, Math.ceil(total / 50)) });
};

const getSettings = async (_req, res) => res.json({ success: true, data: { ready: mailReady(), from: process.env.EMAIL_USER || '', autos: await autoList() } });

const saveSettings = async (req, res) => {
    await saveAutos(req.body?.autos);
    const on = (await autoList()).filter((a) => a.on).map((a) => a.key);
    await audit(req, 'update', 'automatic emails', { label: `On: ${on.join(', ') || 'none'}` });
    res.json({ success: true });
};

// Sends to the signed-in Super Admin only, to check the mailbox settings.
const test = async (req, res) => {
    if (!mailReady()) return fail(res, 503, 'Set EMAIL_USER and EMAIL_PASS in the server’s .env file first');
    try {
        await sendToCustomer(req.user.email, 'Test email from the KAM Global admin panel', '<p>Email is working.</p>', '', { auto: false, byName: req.user.name });
    } catch (err) {
        return fail(res, 502, `The mail server refused: ${err.message.slice(0, 200)}`);
    }
    return res.json({ success: true, data: { to: req.user.email } });
};

module.exports = { compose, send, log, getSettings, saveSettings, test };
