// Candidates added by staff, lists brought in from a spreadsheet, and changes to many at once.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Job = require('../models/Job');
const { STATUSES, SOURCES } = require('../models/Application');
const { audit } = require('../services/audit');
const { mailReady, sendToCustomer } = require('../utils/mailer');
const { escapeHtml } = require('../utils/http');
const { applicationStatus } = require('../services/customerMail');
const apps = require('./applicationController');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const clean = (value, max = 160) => String(value ?? '').trim().slice(0, max);
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// What a typed or imported candidate is made of. Returns a message when something is wrong.
const candidateFrom = (input, job) => {
    const name = clean(input.name, 180).split(/\s+/).filter(Boolean);
    const email = clean(input.email).toLowerCase();
    const phone = clean(input.phone, 30).replace(/[\s-]/g, '');
    const source = clean(input.source, 20).toLowerCase().replace(/[ -]/g, '_') || 'other';
    if (!name.length) return 'Enter the name';
    if (!email && !phone) return 'Enter an email or a phone number';
    if (email && !isEmail(email)) return 'Enter a valid email';
    if (!SOURCES.includes(source) || source === 'website') return `Source is one of: ${SOURCES.filter((s) => s !== 'website').join(', ')}`;
    const position = job ? `${job.title} (${job.location})` : clean(input.position);
    if (!position) return 'Choose a job or enter the position';
    return {
        firstName: name[0].slice(0, 60), lastName: name.slice(1).join(' ').slice(0, 60), email, phone, source, position,
        job: job?._id, board: job?.board || 'careers',
        experience: clean(input.experience, 60), qualification: clean(input.qualification, 120), currentCompany: clean(input.currentcompany ?? input.currentCompany, 120),
        expectedCtc: clean(input.expectedCtc ?? input.expectedpay, 60), noticePeriod: clean(input.noticePeriod ?? input.noticeperiod, 40),
        location: clean(input.location, 180), consent: true,
    };
};

const create = async (req, fields) => {
    const application = new Application({ ...fields, applicationRef: apps.makeRef() });
    application.$locals.by = req.user.name;
    return application;
};

// @route   GET /api/admin/applications/board?job=&source=
// Rejected candidates are left off; they are found through the list.
const board = async (req, res) => {
    const filter = { status: { $ne: 'rejected' } };
    if (mongoose.isValidObjectId(req.query.job)) filter.job = req.query.job;
    if (SOURCES.includes(req.query.source)) filter.source = req.query.source;
    const items = await Application.find(filter).sort({ appliedAt: -1 }).limit(500)
        .select('firstName lastName position experience source status stageHistory appliedAt rating analysis.status analysis.score').lean();
    res.json({
        success: true,
        data: items.map(({ stageHistory, ...a }) => ({ ...a, since: stageHistory?.at(-1)?.at || a.appliedAt })),
    });
};

// @route   GET /api/admin/applications/duplicates?email=&phone=
const duplicates = async (req, res) => res.json({ success: true, data: await apps.sameCandidate(req.query.email, req.query.phone) });

// @route   POST /api/admin/applications   (multipart: the fields below and an optional resume)
const addCandidate = async (req, res) => {
    const drop = () => req.file && fs.promises.unlink(req.file.path).catch(() => {});
    const body = req.body || {};
    const job = mongoose.isValidObjectId(body.job) ? await Job.findById(body.job) : null;
    const fields = candidateFrom(body, job);
    const problem = typeof fields === 'string' ? fields : body.consent !== 'true' && 'Confirm that the candidate agreed to their details being kept';
    if (problem) {
        await drop();
        return fail(res, 400, problem);
    }
    const application = await create(req, fields);
    if (req.file) {
        application.resumePath = path.relative(process.cwd(), req.file.path);
        application.resumeName = req.file.originalname;
    }
    if (clean(body.note, 2000)) application.notes.push({ text: clean(body.note, 2000), by: req.user._id, byName: req.user.name });
    try {
        await application.save();
    } catch (err) {
        await drop();
        throw err;
    }
    await audit(req, 'create', 'candidate', { id: application._id, label: `${application.firstName} ${application.lastName}`.trim() });
    return res.status(201).json({ success: true, data: { _id: application._id } });
};

// @route   POST /api/admin/applications/import   { rows, source, job }
const importCandidates = async (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) return fail(res, 400, 'The file has no rows');
    if (rows.length > 500) return fail(res, 400, 'Import at most 500 rows at a time');
    if (req.body.consent !== true) return fail(res, 400, 'Confirm that these candidates agreed to their details being kept');
    const job = mongoose.isValidObjectId(req.body.job) ? await Job.findById(req.body.job) : null;
    let added = 0;
    const skipped = [];
    for (const [i, row] of rows.entries()) {
        const fields = candidateFrom({ ...row, source: row.source || req.body.source }, job);
        const skip = (why) => skipped.push(`Row ${i + 2}: ${why}`);
        if (typeof fields === 'string') skip(fields);
        else if ((await apps.sameCandidate(fields.email, fields.phone)).length) skip(`${fields.firstName} ${fields.lastName} is already there`);
        else {
            try {
                await (await create(req, fields)).save();
                added += 1;
            } catch {
                skip('could not be saved');
            }
        }
    }
    await audit(req, 'import', 'candidates', { label: `${added} added, ${skipped.length} skipped` });
    return res.json({ success: true, data: { added, skipped: skipped.slice(0, 100) } });
};

// @route   POST /api/admin/applications/bulk   { ids, status } or { ids, subject, message }
const bulk = async (req, res) => {
    const { status, subject, message } = req.body || {};
    const tag = apps.cleanTags([req.body?.tag || ''])[0];
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).filter((id) => mongoose.isValidObjectId(id));
    if (!ids.length || ids.length > 100) return fail(res, 400, 'Select between 1 and 100 candidates');
    const mail = clean(subject, 150) && clean(message, 4000);
    if (!STATUSES.includes(status) && !mail && !tag) return fail(res, 400, 'Choose a stage, or write a subject and message');
    if (mail && !mailReady()) return fail(res, 503, 'Email is not set up on the server');
    const items = await Application.find({ _id: { $in: ids } });
    let done = 0;
    let failed = 0;
    for (const a of items) {
        try {
            if (mail) {
                if (!a.email) throw new Error('no email');
                const html = [`Dear ${a.firstName},`, clean(message, 4000), 'Regards,\nKAM Global AI Recruitment Team']
                    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
                await sendToCustomer(a.email, clean(subject, 150), html, req.user.email, { refType: 'application', refId: a._id, auto: false, byName: req.user.name, body: clean(message, 4000) });
            } else if (tag) {
                a.tags = apps.cleanTags([...a.tags, tag]);
                await a.save();
            } else if (a.status !== status) {
                a.notes.push({ text: `Status changed from ${a.status} to ${status}`, by: req.user._id, byName: req.user.name });
                a.status = status;
                a.$locals.by = req.user.name;
                await a.save();
                applicationStatus(a);
            }
            done += 1;
        } catch {
            failed += 1;
        }
    }
    await audit(req, mail ? 'email' : 'update', 'candidates', { label: `${done} ${mail ? 'emailed' : tag ? `tagged ${tag}` : `moved to ${status}`}${failed ? `, ${failed} failed` : ''}` });
    return res.json({ success: true, data: { done, failed } });
};

// @route   POST /api/admin/applications/:id/add-to-job   { job }
// A second application for another opening, carrying over what is already known about the person.
const addToJob = async (req, res) => {
    const source = mongoose.isValidObjectId(req.params.id) ? await Application.findById(req.params.id).lean() : null;
    if (!source) return fail(res, 404, 'Application not found');
    const job = mongoose.isValidObjectId(req.body?.job) ? await Job.findById(req.body.job) : null;
    if (!job) return fail(res, 400, 'Choose a job');
    const or = [source.email && { email: source.email }, source.phone && { phone: source.phone }].filter(Boolean);
    if (String(source.job) === String(job._id) || (or.length && await Application.exists({ job: job._id, $or: or }))) {
        return fail(res, 400, 'This person is already on that job');
    }
    const { _id, __v, applicationRef, status, stageHistory, interviews, notes, appliedAt, answers, job: _job, position, board: _board, ...person } = source;
    const application = await create(req, { ...person, job: job._id, position: `${job.title} (${job.location})`, board: job.board });
    application.notes.push({ text: `Added from the earlier application ${applicationRef} (${position})`, by: req.user._id, byName: req.user.name });
    await application.save();
    await audit(req, 'create', 'candidate', { id: application._id, label: `${application.firstName} added to ${job.title}` });
    return res.status(201).json({ success: true, data: { _id: application._id } });
};

// @route   GET /api/admin/jobs/:id/questions
const getQuestions = async (req, res) => {
    const job = mongoose.isValidObjectId(req.params.id) ? await Job.findById(req.params.id).select('+questions') : null;
    if (!job) return fail(res, 404, 'Job not found');
    return res.json({ success: true, data: job.questions || [] });
};

// @route   PUT /api/admin/jobs/:id/questions   { questions: [{ text, type, options, required, expected }] }
const saveQuestions = async (req, res) => {
    const job = mongoose.isValidObjectId(req.params.id) ? await Job.findById(req.params.id) : null;
    if (!job) return fail(res, 404, 'Job not found');
    const list = Array.isArray(req.body?.questions) ? req.body.questions : null;
    if (!list || list.length > 10) return fail(res, 400, 'Ask at most 10 questions');
    const questions = [];
    for (const q of list) {
        const item = {
            text: clean(q.text, 300),
            type: ['yesno', 'list'].includes(q.type) ? q.type : 'text',
            options: q.type === 'list' ? [...new Set((Array.isArray(q.options) ? q.options : []).map((o) => clean(o, 100)).filter(Boolean))].slice(0, 20) : [],
            required: q.required === true,
            expected: clean(q.expected, 100),
        };
        if (!item.text) return fail(res, 400, 'Every question needs its wording');
        if (item.type === 'list' && item.options.length < 2) return fail(res, 400, `Give at least two choices for: ${item.text}`);
        questions.push(item);
    }
    await Job.updateOne({ _id: job._id }, { questions }, { runValidators: true, timestamps: false });
    await audit(req, 'update', 'screening questions', { id: job._id, label: job.title });
    return res.json({ success: true, data: (await Job.findById(job._id).select('+questions')).questions });
};

// @route   GET /api/jobs/:id/questions   (public: never the expected answers)
const publicQuestions = async (req, res) => {
    const job = mongoose.isValidObjectId(req.params.id) ? await Job.findOne({ _id: req.params.id, status: 'published' }).select('+questions') : null;
    const data = (job?.questions || []).map(({ _id, text, type, options, required }) => ({ _id, text, type, options, required }));
    return res.json({ success: true, data });
};

module.exports = { board, duplicates, addCandidate, importCandidates, bulk, addToJob, getQuestions, saveQuestions, publicQuestions };
