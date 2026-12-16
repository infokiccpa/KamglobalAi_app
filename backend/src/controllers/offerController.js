const crypto = require('crypto');
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Branch = require('../models/Branch');
const Offer = require('../models/Offer');
const User = require('../models/User');
const { Company } = require('../models/Finance');
const { offerTemplate } = require('../models/Hr');
const { audit } = require('../services/audit');
const { notifyPeople, toUser } = require('../services/notify');
const { escapeHtml } = require('../utils/http');
const { mailReady, sendToCustomer } = require('../utils/mailer');

const APPROVERS = ['super_admin', 'admin'];
const OPEN = ['pending', 'approved', 'sent'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const fail = (res, code, error) => res.status(code).json({ success: false, error });
const text = (value, max) => String(value || '').trim().slice(0, max);
const hash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
const site = () => process.env.SITE_URL || 'https://kamglobalai.com';
const today = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'Asia/Kolkata' }).format(new Date());
const expired = (offer) => offer.validUntil < today(offer.timezone);
const fullName = (a) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ');
const realDate = (value) => DATE.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

const findApplication = async (id) => (mongoose.isValidObjectId(id) ? Application.findById(id) : null);
const latest = (application) => Offer.findOne({ application: application._id }).sort({ createdAt: -1 });
const view = (offer) => offer && { ...offer.toObject(), tokenHash: undefined, expired: offer.status === 'sent' && expired(offer) };

const tellApprovers = async (application, except) => {
    const people = await User.find({ active: true, role: { $in: APPROVERS }, _id: { $ne: except } }).select('email');
    await notifyPeople(people, `Offer waiting for approval: ${fullName(application)}`, [application.position], `/admin/applications/${application._id}`);
};
const askApproval = (application, except) => tellApprovers(application, except).catch((err) => console.error(`Notification failed: ${err.message}`));

// The person who wrote an offer does not approve it. The Super Admin may, or nobody could in a one-owner company.
const mayApprove = (user, offer) => APPROVERS.includes(user.role) && (user.role === 'super_admin' || String(offer.createdBy) !== String(user._id));

// @route   GET /api/admin/applications/:id/offer
const getOffer = async (req, res) => {
    const application = await findApplication(req.params.id);
    if (!application) return fail(res, 404, 'Application not found');
    const [offer, branches] = await Promise.all([latest(application), Branch.find({ active: true }).sort({ name: 1 }).select('name currency')]);
    res.json({ success: true, data: view(offer), branches, canApprove: Boolean(offer) && mayApprove(req.user, offer) });
};

// @route   POST /api/admin/applications/:id/offer   { designation, branch, salary, joiningDate, validUntil }
const createOffer = async (req, res) => {
    const application = await findApplication(req.params.id);
    if (!application) return fail(res, 404, 'Application not found');
    if (['hired', 'rejected'].includes(application.status)) return fail(res, 400, 'This application is closed');
    const previous = await latest(application);
    if (previous && OPEN.includes(previous.status) && !(previous.status === 'sent' && expired(previous))) {
        return fail(res, 400, 'There is already an open offer. Withdraw it first.');
    }
    const body = req.body || {};
    const designation = text(body.designation, 120);
    const salary = Number(body.salary);
    const branch = mongoose.isValidObjectId(body.branch) ? await Branch.findOne({ _id: body.branch, active: true }) : null;
    if (!designation) return fail(res, 400, 'Enter the designation');
    if (!branch) return fail(res, 400, 'Choose a branch');
    if (!(salary > 0) || salary > 1e9) return fail(res, 400, 'Enter the monthly salary');
    if (!realDate(body.joiningDate)) return fail(res, 400, 'Enter the joining date');
    if (!realDate(body.validUntil) || body.validUntil < today(branch.timezone)) return fail(res, 400, 'The offer must be valid until today or later');

    const company = await Company.findOne({ branch: branch._id }).lean();
    const decimals = branch.currency === 'KWD' ? 3 : 2;
    const values = {
        name: fullName(application),
        designation,
        department: '',
        branch: branch.name,
        joining_date: body.joiningDate,
        salary: `${branch.currency} ${salary.toLocaleString('en', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} per month`,
        company: company?.legalName || 'KAM Global',
        date: today(branch.timezone),
    };
    const letter = (await offerTemplate()).replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] || '__________' : whole));
    const offer = await Offer.create({
        application: application._id, branch: branch._id, branchName: branch.name, timezone: branch.timezone, designation, salary,
        currency: branch.currency, joiningDate: body.joiningDate, validUntil: body.validUntil, letter, createdBy: req.user._id, createdByName: req.user.name,
    });
    if (application.status !== 'offer') {
        application.$locals.by = req.user.name;
        application.status = 'offer';
    }
    application.notes.push({ text: 'Offer prepared', by: req.user._id, byName: req.user.name });
    await application.save();
    await audit(req, 'create', 'offer', { label: fullName(application) });
    askApproval(application, req.user._id);
    res.status(201).json({ success: true, data: view(offer) });
};

// @route   POST /api/admin/applications/:id/offer/action   { action: edit | approve | send | withdraw, letter }
const offerAction = async (req, res) => {
    const application = await findApplication(req.params.id);
    if (!application) return fail(res, 404, 'Application not found');
    const offer = await latest(application);
    if (!offer || !OPEN.includes(offer.status)) return fail(res, 400, 'There is no open offer');
    const action = req.body?.action;
    let link = '';
    let emailed = false;

    if (action === 'edit') {
        const letter = text(req.body.letter, 10000);
        if (!letter) return fail(res, 400, 'The letter cannot be empty');
        // Changed wording has to be approved again, and any link already sent stops working.
        Object.assign(offer, { letter, status: 'pending', approvedByName: '', approvedAt: undefined, tokenHash: undefined, sentAt: undefined });
    } else if (action === 'approve') {
        if (offer.status !== 'pending') return fail(res, 400, 'This offer is already approved');
        if (!mayApprove(req.user, offer)) return fail(res, 403, 'An offer is approved by an Admin who did not prepare it');
        Object.assign(offer, { status: 'approved', approvedByName: req.user.name, approvedAt: new Date() });
    } else if (action === 'send') {
        if (offer.status === 'pending') return fail(res, 400, 'The offer has to be approved first');
        if (application.status === 'rejected') return fail(res, 400, 'This application is rejected');
        if (expired(offer)) return fail(res, 400, 'The validity date has passed. Withdraw this offer and make a new one.');
        const token = crypto.randomBytes(32).toString('hex');
        Object.assign(offer, { status: 'sent', tokenHash: hash(token), sentAt: new Date() });
        link = `${site()}/admin/offer/${token}`;
    } else if (action === 'withdraw') {
        Object.assign(offer, { status: 'withdrawn', tokenHash: undefined });
    } else {
        return fail(res, 400, 'Unknown action');
    }

    await offer.save();
    if (link && application.email && mailReady()) {
        try {
            await sendToCustomer(application.email, `Your offer from KAM Global: ${offer.designation}`,
                `<p>Dear ${escapeHtml(application.firstName)},</p><p>We are pleased to send you our offer. Please read it and answer by ${escapeHtml(offer.validUntil)}:</p><p><a href="${escapeHtml(link)}">Open your offer</a></p><p>This link is for you only. Please do not forward it.</p><p>Regards,<br>KAM Global AI Recruitment Team</p>`,
                process.env.EMAIL_USER, { refType: 'application', refId: application._id, byName: req.user.name });
            emailed = true;
        } catch (err) {
            console.error(`Offer email failed: ${err.message}`);
        }
    }
    const done = { edit: 'Offer wording changed', approve: 'Offer approved', send: 'Offer sent', withdraw: 'Offer withdrawn' }[action];
    application.notes.push({ text: done, by: req.user._id, byName: req.user.name });
    await application.save();
    await audit(req, action === 'withdraw' ? 'delete' : 'update', 'offer', { label: `${fullName(application)}: ${done}` });
    if (action === 'approve') toUser(offer.createdBy, `Offer approved: ${fullName(application)}`, ['It can now be sent to the candidate.'], `/admin/applications/${application._id}`);
    if (action === 'edit') askApproval(application, req.user._id);
    res.json({ success: true, data: view(offer), link, emailed });
};

// The candidate's side. The link is the only proof of who is asking, so it shows nothing but the offer.
const fromLink = async (token) => {
    if (!/^[a-f0-9]{64}$/.test(String(token))) return {};
    const offer = await Offer.findOne({ tokenHash: hash(token) });
    const application = offer && await Application.findById(offer.application);
    if (!application) return {};
    const closed = offer.status === 'withdrawn' || (offer.status === 'sent' && (expired(offer) || application.status === 'rejected'));
    return closed ? {} : { offer, application };
};
const publicOffer = (offer, application) => ({
    name: fullName(application), designation: offer.designation, letter: offer.letter, validUntil: offer.validUntil, status: offer.status, responseName: offer.responseName || '',
});
const GONE = 'This offer link is not valid any more. Please contact our recruitment team.';

// @route   GET /api/offers/:token
const readPublic = async (req, res) => {
    const { offer, application } = await fromLink(req.params.token);
    if (!offer) return fail(res, 404, GONE);
    res.set('Cache-Control', 'no-store').json({ success: true, data: publicOffer(offer, application) });
};

// @route   POST /api/offers/:token   { decision: accept | decline, name, note }
const respond = async (req, res) => {
    const { offer, application } = await fromLink(req.params.token);
    if (!offer) return fail(res, 404, GONE);
    const { decision } = req.body || {};
    const name = text(req.body?.name, 120);
    if (!['accept', 'decline'].includes(decision)) return fail(res, 400, 'Choose accept or decline');
    if (name.length < 2) return fail(res, 400, 'Type your full name');
    const status = decision === 'accept' ? 'accepted' : 'declined';
    // Only one answer counts, even if the button is pressed twice.
    const answered = await Offer.findOneAndUpdate(
        { _id: offer._id, status: 'sent' },
        { status, respondedAt: new Date(), responseName: name, responseNote: text(req.body?.note, 1000), responseIp: req.ip || '' },
        { new: true }
    );
    if (!answered) return fail(res, 400, 'This offer has already been answered');
    application.$locals.by = 'Candidate';
    if (status === 'accepted') application.status = 'hired';
    application.notes.push({ text: `Offer ${status} by the candidate (typed name: ${name})`, byName: 'Candidate' });
    await application.save();
    toUser(offer.createdBy, `Offer ${status}: ${fullName(application)}`, [application.position], `/admin/applications/${application._id}`);
    res.json({ success: true, data: publicOffer(answered, application) });
};

module.exports = { getOffer, createOffer, offerAction, readPublic, respond };
