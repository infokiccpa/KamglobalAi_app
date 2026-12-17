// HR helpdesk, confirming probation, and renewing visas, IDs and permits.
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const { EmployeeDocument } = require('../models/Hr');
const { Ticket } = require('../models/HrPlus');
const { audit } = require('../services/audit');
const hr = require('../services/hr');
const notify = require('../services/notify');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const mine = (req) => Employee.findOne({ user: req.user._id });
const note = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });
const today = () => new Date().toISOString().slice(0, 10);

// ---- Helpdesk ----
const CATEGORIES = ['payroll', 'leave', 'policy', 'it', 'grievance', 'other'];
// Confidential cases need the right to see sensitive records.
const seesTicket = (req, row, person) => hr.isSelf(req, person) || (req.hr.includes('view') && (!row.confidential || req.hr.includes('sensitive')));

// @route   GET /api/admin/hr/tickets
const listTickets = async (req, res) => {
    const own = await mine(req);
    const reach = req.hr.includes('view') ? await Employee.find(await hr.employeeFilter(req)).distinct('_id') : [];
    const rows = await Ticket.find({ employee: { $in: [...reach, ...(own ? [own._id] : [])] } }).sort({ updatedAt: -1 }).limit(500).populate('employee', 'name code user');
    const data = rows.filter((r) => r.employee && seesTicket(req, r, r.employee)).map((r) => ({ ...r.toObject(), mine: String(r.employee.user || '') === String(req.user._id) }));
    res.json({ success: true, data: { canFile: Boolean(own), categories: CATEGORIES, staff: req.hr.includes('edit'), rows: data } });
};
// @route   POST /api/admin/hr/tickets   { category, subject, message, confidential }
const openTicket = async (req, res) => {
    const own = await mine(req);
    if (!own || own.status === 'exited') return fail(res, 404, 'No employee record');
    const { category = 'other', subject, message = '', confidential } = req.body || {};
    if (!CATEGORIES.includes(category)) return fail(res, 400, 'Choose a category');
    if (!String(message).trim()) return fail(res, 400, 'Write your message');
    const row = await Ticket.create({
        employee: own._id, category, subject, confidential: category === 'grievance' ? confidential !== false : Boolean(confidential),
        thread: [{ name: own.name, staff: false, text: String(message).slice(0, 2000) }],
    });
    notify.toRole('hrm', row.confidential ? 'sensitive' : 'edit', { branch: own.branch, except: req.user._id }, `HR helpdesk: ${row.subject}`, [`From ${own.name}, ${category}.${row.confidential ? ' Confidential.' : ''}`], '/admin/hr/helpdesk');
    await audit(req, 'create', 'helpdesk case', note(own, row.subject));
    res.status(201).json({ success: true, data: row });
};
// @route   POST /api/admin/hr/tickets/:id/reply   { text, status? }
const replyTicket = async (req, res) => {
    const row = oid(req.params.id) ? await Ticket.findById(req.params.id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person || !seesTicket(req, row, person)) return fail(res, 404, 'Not found');
    const own = hr.isSelf(req, person);
    if (!own && !req.hr.includes('edit')) return fail(res, 403, 'You do not have permission for this action');
    const text = String(req.body?.text || '').trim();
    const { status } = req.body || {};
    if (status && !['open', 'in_progress', 'resolved'].includes(status)) return fail(res, 400, 'Invalid status');
    if (!text && !status) return fail(res, 400, 'Write a reply');
    if (text) row.thread.push({ name: req.user.name, staff: !own, text: text.slice(0, 2000) });
    if (status && !own) row.status = status;
    // The employee answering a resolved case opens it again.
    if (own && text && row.status === 'resolved') row.status = 'open';
    await row.save();
    if (!own && text) notify.toEmployee(person, `Reply on your HR case: ${row.subject}`, [text.slice(0, 300)], '/admin/hr/helpdesk');
    await audit(req, 'reply', 'helpdesk case', note(person, row.subject));
    return res.json({ success: true, data: row });
};

// ---- Probation ----
// @route   GET /api/admin/hr/probation
const listProbation = async (req, res) => {
    const rows = await Employee.find({ $and: [await hr.employeeFilter(req), { status: { $ne: 'exited' }, probationEnds: { $gt: '' }, probationStatus: { $ne: 'confirmed' } }] })
        .select('name code designation probationEnds probationStatus probationNote user').sort({ probationEnds: 1 }).limit(500).lean();
    const now = today();
    res.json({ success: true, data: rows.map((e) => ({ ...e, mine: String(e.user || '') === String(req.user._id), days: Math.round((Date.parse(e.probationEnds) - Date.parse(now)) / 86400000) })) });
};
// @route   POST /api/admin/hr/probation/:id   { decision: confirm | extend, until, note }
const decideProbation = async (req, res) => {
    const person = oid(req.params.id) ? await hr.findEmployee(req, req.params.id) : null;
    if (!person || !person.probationEnds || person.status === 'exited') return fail(res, 404, 'Employee not found');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to decide this');
    const { decision, until = '', note: text = '' } = req.body || {};
    if (decision === 'confirm') {
        Object.assign(person, { probationStatus: 'confirmed', probationNote: String(text).slice(0, 300) });
    } else if (decision === 'extend') {
        if (!hr.isDay(until) || until <= person.probationEnds) return fail(res, 400, 'Choose a date after the current end of probation');
        Object.assign(person, { probationStatus: 'extended', probationEnds: until, probationNote: String(text).slice(0, 300) });
    } else return fail(res, 400, 'Choose to confirm or extend');
    await person.save();
    notify.toEmployee(person, decision === 'confirm' ? 'Your probation is confirmed' : 'Your probation is extended', [decision === 'extend' ? `New end date: ${until}.` : 'Congratulations.', person.probationNote].filter(Boolean));
    await audit(req, decision, 'probation', note(person, decision === 'extend' ? `until ${until}` : 'confirmed'));
    return res.json({ success: true });
};

// ---- Visa, ID and permit renewals ----
const RENEWABLE = ['passport', 'civil_id', 'visa', 'contract', 'id_proof'];
// @route   GET /api/admin/hr/renewals   (everything expired or expiring within 180 days)
const listRenewals = async (req, res) => {
    const staff = await Employee.find({ $and: [await hr.employeeFilter(req), { status: { $ne: 'exited' } }] }).select('name code branch').lean();
    const byId = new Map(staff.map((e) => [String(e._id), e]));
    const now = today();
    const rows = await EmployeeDocument.find({ employee: { $in: [...byId.keys()] }, expiresOn: { $ne: '', $lte: hr.addDays(now, 180) } }).sort({ expiresOn: 1 }).limit(1000).lean();
    res.json({ success: true, data: rows.map((d) => ({
        _id: d._id, title: d.title, type: d.type, expiresOn: d.expiresOn, days: Math.round((Date.parse(d.expiresOn) - Date.parse(now)) / 86400000),
        renewalStatus: d.renewalStatus, renewalNote: d.renewalNote, employee: { _id: d.employee, name: byId.get(String(d.employee)).name, code: byId.get(String(d.employee)).code },
        renewable: RENEWABLE.includes(d.type),
    })) });
};
// @route   PATCH /api/admin/hr/renewals/:id   { renewalStatus, renewalNote }
const updateRenewal = async (req, res) => {
    const doc = oid(req.params.id) ? await EmployeeDocument.findById(req.params.id) : null;
    const person = doc ? await hr.findEmployee(req, doc.employee) : null;
    if (!doc || !person) return fail(res, 404, 'Not found');
    const { renewalStatus = '', renewalNote = '' } = req.body || {};
    if (!['', 'started', 'submitted'].includes(renewalStatus)) return fail(res, 400, 'Invalid status');
    Object.assign(doc, { renewalStatus, renewalNote: String(renewalNote).slice(0, 300) });
    await doc.save();
    await audit(req, 'update', 'renewal', note(person, `${doc.title}: ${renewalStatus || 'not started'}`));
    return res.json({ success: true });
};

module.exports = { listTickets, openTicket, replyTicket, listProbation, decideProbation, listRenewals, updateRenewal };
