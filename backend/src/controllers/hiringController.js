// Requests to hire, staff referrals and the recruitment reports.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Job = require('../models/Job');
const Offer = require('../models/Offer');
const Requisition = require('../models/Requisition');
const User = require('../models/User');
const { STATUSES, SOURCES } = require('../models/Application');
const { audit } = require('../services/audit');
const { notifyPeople, hrPeople, toUser } = require('../services/notify');
const apps = require('./applicationController');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const clean = (value, max = 160) => String(value ?? '').trim().slice(0, max);
const APPROVERS = ['super_admin', 'admin'];
const tell = (find, title, lines, link) => Promise.resolve(find)
    .then((people) => notifyPeople(people, title, lines, link))
    .catch((err) => console.error(`Notification failed: ${err.message}`));

// @route   GET /api/admin/requisitions
const listRequisitions = async (req, res) => {
    const filter = req.user.role === 'department_manager' ? { requestedBy: req.user._id } : {};
    const data = await Requisition.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    const approver = APPROVERS.includes(req.user.role);
    // The one who asked does not approve, except the Super Admin.
    const mayDecide = (r) => approver && r.status === 'pending' && (req.user.role === 'super_admin' || String(r.requestedBy) !== String(req.user._id));
    res.json({ success: true, data: data.map((r) => ({ ...r, canDecide: mayDecide(r) })) });
};

// @route   POST /api/admin/requisitions   { title, department, location, vacancies, experience, reason }
const createRequisition = async (req, res) => {
    const body = req.body || {};
    const fields = {
        title: clean(body.title, 120), department: clean(body.department, 60), location: clean(body.location, 120),
        experience: clean(body.experience, 120), reason: clean(body.reason, 2000), vacancies: Number(body.vacancies) || 1,
    };
    if (!fields.title || !fields.location || !fields.reason) return fail(res, 400, 'Enter the role, the place and the reason');
    if (!Number.isInteger(fields.vacancies) || fields.vacancies < 1 || fields.vacancies > 100) return fail(res, 400, 'Ask for 1 to 100 people');
    const item = await Requisition.create({ ...fields, requestedBy: req.user._id, byName: req.user.name });
    await audit(req, 'create', 'hiring request', { id: item._id, label: item.title });
    tell(User.find({ active: true, role: { $in: APPROVERS }, _id: { $ne: req.user._id } }).select('email'),
        `Hiring request: ${item.title}`, [`${req.user.name} asks for ${item.vacancies} in ${item.location}.`], '/admin/requisitions');
    return res.status(201).json({ success: true, data: item });
};

// @route   POST /api/admin/requisitions/:id/decide   { approve, note }
const decideRequisition = async (req, res) => {
    const item = mongoose.isValidObjectId(req.params.id) ? await Requisition.findById(req.params.id) : null;
    if (!item) return fail(res, 404, 'Request not found');
    if (req.user.role !== 'super_admin' && String(item.requestedBy) === String(req.user._id)) return fail(res, 403, 'Someone else has to decide your own request');
    const approve = req.body?.approve === true;
    const claimed = await Requisition.findOneAndUpdate(
        { _id: item._id, status: 'pending' },
        { status: approve ? 'approved' : 'rejected', decidedByName: req.user.name, decidedAt: new Date(), decisionNote: clean(req.body?.note, 1000) },
        { new: true }
    );
    if (!claimed) return fail(res, 400, 'This request is already decided');
    if (approve) {
        const job = await Job.create({
            title: claimed.title, location: claimed.location, department: claimed.department, experience: claimed.experience, vacancies: claimed.vacancies,
            board: 'careers', status: 'draft', createdBy: req.user._id, updatedBy: req.user._id,
        });
        claimed.job = job._id;
        await claimed.save();
    }
    await audit(req, 'update', 'hiring request', { id: claimed._id, label: `${claimed.title}: ${claimed.status}` });
    toUser(claimed.requestedBy, `Hiring request ${claimed.status}: ${claimed.title}`, [claimed.decisionNote || ''], '/admin/requisitions');
    return res.json({ success: true, data: claimed });
};

// What the person who referred someone is told: how far it got, not how the candidate was judged.
const PROGRESS = { pending: 'Received', hired: 'Hired', rejected: 'Closed' };

// @route   GET /api/admin/core/referrals
const myReferrals = async (req, res) => {
    const [jobs, mine] = await Promise.all([
        Job.find({ status: 'published' }).sort({ publishedAt: -1 }).limit(100).select('title location').lean(),
        Application.find({ referredBy: req.user._id }).sort({ appliedAt: -1 }).limit(100).select('firstName lastName position status appliedAt').lean(),
    ]);
    res.json({
        success: true,
        jobs,
        data: mine.map((a) => ({ _id: a._id, name: `${a.firstName} ${a.lastName || ''}`.trim(), position: a.position, appliedAt: a.appliedAt, progress: PROGRESS[a.status] || 'In progress' })),
    });
};

// @route   POST /api/admin/core/referrals   (multipart: name, email, phone, job, note, consent, optional resume)
const refer = async (req, res) => {
    const drop = () => req.file && fs.promises.unlink(req.file.path).catch(() => {});
    const body = req.body || {};
    const name = clean(body.name, 180).split(/\s+/).filter(Boolean);
    const email = clean(body.email).toLowerCase();
    const phone = clean(body.phone, 30).replace(/[\s-]/g, '');
    const job = mongoose.isValidObjectId(body.job) ? await Job.findOne({ _id: body.job, status: 'published' }) : null;
    let problem = '';
    if (!name.length) problem = 'Enter their name';
    else if (!email && !phone) problem = 'Enter an email or a phone number';
    else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problem = 'Enter a valid email';
    else if (!job) problem = 'Choose an open job';
    else if (body.consent !== 'true') problem = 'Confirm that they agreed to you sharing their details';
    else if ((await apps.sameCandidate(email, phone)).length) problem = 'This person is already in our records';
    if (problem) {
        await drop();
        return fail(res, 400, problem);
    }
    const application = new Application({
        firstName: name[0].slice(0, 60), lastName: name.slice(1).join(' ').slice(0, 60), email, phone, source: 'referral', consent: true,
        job: job._id, position: `${job.title} (${job.location})`, board: job.board, applicationRef: apps.makeRef(),
        referredBy: req.user._id, referredByName: req.user.name,
    });
    if (req.file) {
        application.resumePath = path.relative(process.cwd(), req.file.path);
        application.resumeName = req.file.originalname;
    }
    application.$locals.by = req.user.name;
    const why = clean(body.note, 1000);
    application.notes.push({ text: `Referred by ${req.user.name}${why ? `: ${why}` : ''}`, by: req.user._id, byName: req.user.name });
    try {
        await application.save();
    } catch (err) {
        await drop();
        throw err;
    }
    tell(hrPeople(), `Referral from ${req.user.name}`, [application.position], `/admin/applications/${application._id}`);
    return res.status(201).json({ success: true });
};

const ORDER = STATUSES.filter((s) => s !== 'rejected');
const DAY = 86400000;
const dayOf = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v)) ? new Date(v) : null);

// @route   GET /api/admin/applications/reports?from=YYYY-MM-DD&to=YYYY-MM-DD&job=&source=
// Counted from the candidates who applied in the period.
const reports = async (req, res) => {
    const filter = {};
    const from = dayOf(req.query.from);
    const to = dayOf(req.query.to);
    if (from || to) filter.appliedAt = { ...(from && { $gte: from }), ...(to && { $lt: new Date(to.getTime() + DAY) }) };
    if (mongoose.isValidObjectId(req.query.job)) filter.job = req.query.job;
    if (SOURCES.includes(req.query.source)) filter.source = req.query.source;
    const items = await Application.find(filter).select('status source position stageHistory appliedAt').lean();

    // The furthest stage each one reached, even if rejected later.
    const reached = items.map((a) => Math.max(0, ORDER.indexOf(a.status), ...(a.stageHistory || []).map((h) => ORDER.indexOf(h.status))));
    const funnel = ORDER.map((stage, i) => ({ stage, count: reached.filter((r) => r >= i).length }));
    const group = (key) => {
        const out = new Map();
        items.forEach((a, i) => {
            const name = key(a);
            const row = out.get(name) || { name, total: 0, interview: 0, hired: 0, rejected: 0 };
            row.total += 1;
            if (reached[i] >= ORDER.indexOf('interview')) row.interview += 1;
            if (a.status === 'hired') row.hired += 1;
            if (a.status === 'rejected') row.rejected += 1;
            out.set(name, row);
        });
        return [...out.values()].sort((a, b) => b.total - a.total);
    };
    const days = items.filter((a) => a.status === 'hired').map((a) => {
        const hired = [...(a.stageHistory || [])].reverse().find((h) => h.status === 'hired');
        return hired ? (new Date(hired.at) - new Date(a.appliedAt)) / DAY : null;
    }).filter((d) => d !== null);
    const offers = await Offer.aggregate([
        { $match: { application: { $in: items.map((a) => a._id) }, sentAt: { $ne: null } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const offerCount = Object.fromEntries(offers.map((o) => [o._id, o.count]));

    res.json({
        success: true,
        data: {
            total: items.length,
            funnel,
            sources: group((a) => a.source || 'website'),
            jobs: group((a) => a.position).slice(0, 100),
            hired: days.length,
            daysToHire: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null,
            offers: { sent: offers.reduce((sum, o) => sum + o.count, 0), accepted: offerCount.accepted || 0, declined: offerCount.declined || 0 },
        },
    });
};

module.exports = { listRequisitions, createRequisition, decideRequisition, myReferrals, refer, reports };
