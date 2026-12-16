// Emailing documents and payment reminders to customers, and repeating invoices.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const { FinDocument, Party, Recurring } = require('../models/Finance');
const { audit } = require('../services/audit');
const { isDay, clock } = require('../services/hr');
const fin = require('../services/finance');
const { runRecurring, planFor, EVERY } = require('../services/recurring');
const { NAMES, outstanding, sendDocument } = require('../services/customerMail');
const { mailReady, uniqueEmails } = require('../utils/mailer');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const findDoc = (req, id) => (mongoose.isValidObjectId(id) ? FinDocument.findOne(fin.branchFilter(req, { _id: id })) : null);
// @route   POST /api/admin/fin/documents/:id/email   { reminder }
const emailDocument = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc) return fail(res, 404, 'Not found');
    const reminder = Boolean(req.body?.reminder);
    if (!['issued', 'accepted'].includes(doc.status)) return fail(res, 400, 'Only an issued document can be sent');
    if (reminder && (doc.kind !== 'invoice' || outstanding(doc) <= 0)) return fail(res, 400, 'Nothing is left to pay');
    // The address on the customer record, so mail cannot be pointed somewhere else from here.
    const customer = await Party.findById(doc.customer);
    const [to] = uniqueEmails([customer?.email]);
    if (!to) return fail(res, 400, 'Add an email address to this customer first');
    if (!mailReady()) return fail(res, 503, 'Email is not set up on the server');

    try {
        await sendDocument(doc, to, { reminder, user: req.user });
    } catch (err) {
        console.error(`Document email failed: ${err.message}`);
        return fail(res, 502, 'The mail server did not accept the message. Try again later.');
    }
    await audit(req, reminder ? 'send reminder' : 'email', NAMES[doc.kind].toLowerCase(), { id: doc._id, label: `${doc.number} to ${to}` });
    res.json({ success: true, data: { to } });
};

// ---- Repeating invoices ----
// @route   GET /api/admin/fin/recurring
const listRecurring = async (req, res) => {
    const plans = await Recurring.find(fin.branchFilter(req)).sort({ active: -1, nextDate: 1 }).limit(500)
        .populate({ path: 'source', select: 'number total currency customer', populate: { path: 'customer', select: 'name' } });
    res.json({
        success: true,
        data: plans.map((p) => ({
            _id: p._id, every: p.every, nextDate: p.nextDate, active: p.active,
            source: p.source && { _id: p.source._id, number: p.source.number, customer: p.source.customer?.name, currency: p.source.currency, total: fin.fromMinor(p.source.total, p.source.currency) },
        })),
    });
};

// @route   POST /api/admin/fin/documents/:id/repeat   { every, nextDate }
const repeatInvoice = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc || doc.kind !== 'invoice') return fail(res, 404, 'Not found');
    if (doc.status !== 'issued') return fail(res, 400, 'Issue the invoice first');
    const { every, nextDate } = req.body || {};
    const today = clock((await Branch.findById(doc.branch)).timezone).day;
    if (!EVERY.includes(every)) return fail(res, 400, 'Choose how often');
    if (!isDay(nextDate) || nextDate < today) return fail(res, 400, 'The next date cannot be in the past');
    if (await planFor(doc)) return fail(res, 409, 'This invoice already repeats');
    const plan = await Recurring.create({ source: doc._id, branch: doc.branch, every, nextDate, anchor: Number(nextDate.slice(8)), createdBy: req.user._id });
    await audit(req, 'create', 'repeating invoice', { id: plan._id, label: `${doc.number} every ${every}` });
    await runRecurring();
    res.status(201).json({ success: true });
};

// @route   POST /api/admin/fin/recurring/:id/stop
const stopRecurring = async (req, res) => {
    const plan = mongoose.isValidObjectId(req.params.id)
        ? await Recurring.findOneAndUpdate(fin.branchFilter(req, { _id: req.params.id }), { active: false })
        : null;
    if (!plan) return fail(res, 404, 'Not found');
    await audit(req, 'stop', 'repeating invoice', { id: plan._id, label: `every ${plan.every}` });
    res.json({ success: true });
};

module.exports = { emailDocument, listRecurring, repeatInvoice, stopRecurring };
