// What an interviewer sees and records: only the rounds they were put on.
const mongoose = require('mongoose');
const Application = require('../models/Application');
const User = require('../models/User');
const { audit } = require('../services/audit');
const apps = require('./applicationController');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const onPanel = (round, user) => round.panel.some((id) => String(id) === String(user._id));

// @route   GET /api/admin/applications/panel-users
const panelUsers = async (_req, res) => res.json({ success: true, data: await User.find({ active: true }).select('name role').sort({ name: 1 }) });

// @route   GET /api/admin/core/interviews
// Salary, contact details and other people's notes are left out. Others' feedback appears only after
// the person has given their own, so one opinion does not steer the next.
const mine = async (req, res) => {
    const list = await Application.find({ 'interviews.panel': req.user._id })
        .select('firstName lastName position experience qualification currentCompany resumePath interviews').lean();
    const rows = list.flatMap((a) => a.interviews.filter((i) => onPanel(i, req.user)).map((i) => {
        const own = i.feedback?.find((f) => String(f.by) === String(req.user._id));
        return {
            _id: i._id, application: a._id, name: `${a.firstName} ${a.lastName}`.trim(), position: a.position,
            experience: a.experience, qualification: a.qualification, currentCompany: a.currentCompany, hasResume: Boolean(a.resumePath),
            round: i.round, mode: i.mode, scheduledAt: i.scheduledAt, outcome: i.outcome, meetingLink: i.meetingLink, notes: i.notes,
            own: own || null, others: own ? i.feedback.filter((f) => f !== own) : [],
        };
    }));
    res.json({ success: true, data: rows.sort((x, y) => y.scheduledAt - x.scheduledAt) });
};

// @route   POST /api/admin/core/interviews/:application/:interview/feedback
const giveFeedback = async (req, res) => {
    const application = oid(req.params.application) ? await Application.findById(req.params.application) : null;
    const round = application && oid(req.params.interview) ? application.interviews.id(req.params.interview) : null;
    if (!round || !onPanel(round, req.user)) return fail(res, 404, 'Not found');
    const scores = ['skills', 'communication', 'culture'].map((k) => [k, Number(req.body?.[k])]);
    if (scores.some(([, v]) => !Number.isInteger(v) || v < 1 || v > 5) || typeof req.body.recommend !== 'boolean') {
        return fail(res, 400, 'Rate all three from 1 to 5 and say whether you recommend the candidate');
    }
    const feedback = { ...Object.fromEntries(scores), recommend: req.body.recommend, comments: String(req.body.comments || '').trim().slice(0, 2000), by: req.user._id, byName: req.user.name, at: new Date() };
    const own = round.feedback.find((f) => String(f.by) === String(req.user._id));
    if (own) own.set(feedback);
    else round.feedback.push(feedback);
    await application.save();
    await audit(req, 'feedback', 'interview', { id: application._id, label: `${application.firstName} ${application.lastName}`.trim() });
    return res.json({ success: true });
};

// @route   GET /api/admin/core/interviews/:application/resume
const resume = async (req, res) => {
    const application = oid(req.params.application) ? await Application.findOne({ _id: req.params.application, 'interviews.panel': req.user._id }) : null;
    if (!application) return fail(res, 404, 'Not found');
    return apps.sendDocument(application, 'resume', res);
};

module.exports = { panelUsers, mine, giveFeedback, resume };
