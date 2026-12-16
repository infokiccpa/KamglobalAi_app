// Company announcements, and one search box over the records a person is allowed to see.
const mongoose = require('mongoose');
const Announcement = require('../models/Announcement');
const Application = require('../models/Application');
const CrmLead = require('../models/CrmLead');
const Employee = require('../models/Employee');
const { Party, FinDocument } = require('../models/Finance');
const { ACCESS } = require('../permissions');
const { grantFor, visibleOwners } = require('../services/access');
const { audit } = require('../services/audit');
const hr = require('../services/hr');
const fin = require('../services/finance');
const { escapeRegex } = require('../utils/http');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const today = () => new Date().toISOString().slice(0, 10);
const mayPost = async (user) => ['super_admin', 'admin'].includes(user.role) || (await grantFor(user.role, 'hrm')).actions.includes('edit');

// The notices meant for this person that are still current.
const current = async (user, everything) => {
    const own = (await Employee.findOne({ user: user._id }).select('branch'))?.branch || user.branch || null;
    const filter = everything ? {} : { branch: { $in: [null, own] }, $or: [{ until: '' }, { until: { $gte: today() } }] };
    return Announcement.find(filter).sort({ createdAt: -1 }).limit(100).populate('branch', 'name');
};

// @route   GET /api/admin/core/announcements
const listAnnouncements = async (req, res) => {
    const canPost = await mayPost(req.user);
    res.json({ success: true, data: await current(req.user, canPost), canPost, branches: canPost ? await hr.allBranches() : [] });
};

// @route   POST /api/admin/core/announcements   { title, body, branch, until }
const createAnnouncement = async (req, res) => {
    if (!await mayPost(req.user)) return fail(res, 403, 'You do not have permission for this action');
    const { title, body, branch, until } = req.body || {};
    const made = await Announcement.create({ title, body, until: until || '', branch: mongoose.isValidObjectId(branch) ? branch : null, byName: req.user.name });
    await audit(req, 'create', 'announcement', { id: made._id, label: made.title });
    return res.status(201).json({ success: true });
};

// @route   DELETE /api/admin/core/announcements/:id
const removeAnnouncement = async (req, res) => {
    if (!await mayPost(req.user)) return fail(res, 403, 'You do not have permission for this action');
    const gone = mongoose.isValidObjectId(req.params.id) ? await Announcement.findByIdAndDelete(req.params.id) : null;
    if (!gone) return fail(res, 404, 'Not found');
    await audit(req, 'delete', 'announcement', { id: gone._id, label: gone.title });
    return res.json({ success: true });
};

// @route   GET /api/admin/core/search?q=
// Each kind of record is looked at only with the right to view it, within the same limits as its own screen.
const search = async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 80);
    if (q.length < 2) return res.json({ success: true, data: [] });
    const re = new RegExp(escapeRegex(q), 'i');
    const role = req.user.role;
    const [crm, hrm, money] = await Promise.all(['crm', 'hrm', 'fin'].map((m) => grantFor(role, m)));
    const found = [];
    const add = (kind, rows, map) => rows.forEach((r) => found.push({ kind, ...map(r) }));

    if (crm.actions.includes('view')) {
        const owners = await visibleOwners(req.user, crm.scope);
        add('Lead', await CrmLead.find({ deletedAt: null, ...(owners && { owner: { $in: owners } }), $or: [{ companyName: re }, { contactPerson: re }, { email: re }, { phone: re }, { leadId: re }] }).limit(6).select('companyName contactPerson').lean(),
            (l) => ({ label: l.companyName, note: l.contactPerson, to: `/admin/crm/leads/${l._id}` }));
    }
    if (hrm.actions.includes('view')) {
        req.hr = hrm.actions;
        req.hrScope = hrm.scope;
        add('Employee', await Employee.find({ $and: [await hr.employeeFilter(req), { $or: [{ name: re }, { code: re }, { workEmail: re }] }] }).limit(6).select('name code designation').lean(),
            (e) => ({ label: e.name, note: [e.code, e.designation].filter(Boolean).join(' · '), to: `/admin/hr/employees/${e._id}` }));
    }
    if (money.actions.includes('view')) {
        req.finScope = money.scope;
        add('Invoice', await FinDocument.find(fin.branchFilter(req, { $or: [{ number: re }, { 'buyer.name': re }] })).sort({ date: -1 }).limit(6).select('number buyer kind').lean(),
            (d) => ({ label: d.number || 'Draft', note: d.buyer?.name, to: `/admin/fin/documents/${d._id}` }));
        add('Customer / vendor', await Party.find({ name: re }).limit(6).select('name kind').lean(), (p) => ({ label: p.name, note: p.kind, to: '/admin/fin/parties' }));
    }
    if ((ACCESS[role]?.applications || 'none') !== 'none') {
        add('Application', await Application.find({ $or: [{ firstName: re }, { lastName: re }, { email: re }, { applicationRef: re }] }).sort({ appliedAt: -1 }).limit(6).select('firstName lastName position').lean(),
            (a) => ({ label: `${a.firstName} ${a.lastName}`, note: a.position, to: `/admin/applications/${a._id}` }));
    }
    return res.json({ success: true, data: found });
};

module.exports = { listAnnouncements, createAnnouncement, removeAnnouncement, search };
