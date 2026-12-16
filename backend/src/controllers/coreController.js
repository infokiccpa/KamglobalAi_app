const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { runReminders } = require('../services/reminders');
const { audit, diff } = require('../services/audit');
const { allBranches } = require('../services/hr');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const BRANCH_FIELDS = ['code', 'name', 'country', 'currency', 'timezone', 'weekend', 'shiftStart', 'active', 'officeIps', 'officeLocation'];
const problemWith = (branch) => {
    if (!/^[A-Z]{2}$/.test(branch.country)) return 'Country is a two letter code, such as IN or KW';
    if (!Intl.supportedValuesOf('currency').includes(branch.currency)) return 'Currency is a three letter code, such as INR or KWD';
    try {
        new Intl.DateTimeFormat('en', { timeZone: branch.timezone });
    } catch {
        return 'Timezone looks like Asia/Kolkata or Asia/Kuwait';
    }
    return null;
};

const assign = (branch, body) => {
    BRANCH_FIELDS.forEach((key) => { if (body[key] !== undefined) branch[key] = body[key]; });
};

// @route   GET /api/admin/core/notifications   (your own only)
const listNotifications = async (req, res) => {
    const [data, unread] = await Promise.all([
        Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
        Notification.countDocuments({ user: req.user._id, readAt: null }),
    ]);
    res.json({ success: true, data, unread });
};

// @route   POST /api/admin/core/notifications/read
const readNotifications = async (req, res) => {
    await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
    res.json({ success: true });
};

// Sends anything due now instead of waiting for the hourly check.
// @route   POST /api/admin/core/reminders
const sendReminders = async (_req, res) => {
    await runReminders();
    res.json({ success: true });
};

// @route   GET /api/admin/core/branches
const listBranches = async (req, res) => res.json({ success: true, data: await allBranches(), yourAddress: (req.ip || '').replace(/^::ffff:/, '') });

// @route   POST /api/admin/core/branches  and  PATCH /api/admin/core/branches/:id
const saveBranch = async (req, res) => {
    let branch = new Branch();
    if (req.params.id) {
        branch = mongoose.isValidObjectId(req.params.id) ? await Branch.findById(req.params.id) : null;
        if (!branch) return fail(res, 404, 'Branch not found');
    }
    const before = branch.toObject();
    assign(branch, req.body || {});
    await branch.validate();
    const problem = problemWith(branch);
    if (problem) return fail(res, 400, problem);
    if (await Branch.exists({ code: branch.code, _id: { $ne: branch._id } })) return fail(res, 409, 'A branch with this code already exists');

    await branch.save();
    await audit(req, req.params.id ? 'update' : 'create', 'branch', { id: branch._id, label: branch.name },
        diff(req.params.id ? before : {}, branch.toObject(), BRANCH_FIELDS));
    res.status(req.params.id ? 200 : 201).json({ success: true, data: branch });
};

// @route   GET /api/admin/core/audit
const listAudit = async (req, res) => {
    const filter = {};
    if (req.query.entity) filter.entity = String(req.query.entity);
    const limit = 50;
    const page = Math.max(1, Number(req.query.page) || 1);
    const [total, data, entities] = await Promise.all([
        AuditLog.countDocuments(filter),
        AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
        AuditLog.distinct('entity'),
    ]);
    res.json({ success: true, total, page, pages: Math.max(1, Math.ceil(total / limit)), entities, data });
};

module.exports = { listNotifications, readNotifications, sendReminders, listBranches, saveBranch, listAudit };
