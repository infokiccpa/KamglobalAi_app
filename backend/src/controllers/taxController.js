// India: income tax declarations with proof, checked by HR and counted in the monthly TDS when the branch asks for it.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const { TaxDeclaration } = require('../models/HrPlus');
const { audit } = require('../services/audit');
const hr = require('../services/hr');
const notify = require('../services/notify');

const HR_DIR = 'uploads/hr';
const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const mine = (req) => Employee.findOne({ user: req.user._id });
const note = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });
const drop = (file) => (file ? fs.promises.unlink(path.join(HR_DIR, path.basename(file))).catch(() => {}) : Promise.resolve());
const thisYear = () => { const now = new Date(); return now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1; };
const safe = (d) => { const o = d.toObject(); o.items.forEach((i) => { i.hasProof = Boolean(i.proofStored); delete i.proofStored; }); return o; };

// The declaration and its owner, for the owner or for HR. Tax proofs show a person's investments and rent, so they are as
// private as the personal details: a manager's approval right is not enough, the right to see private records is needed too.
const checks = (req) => req.hr.includes('approve') && req.hr.includes('sensitive');
const open = async (req, id) => {
    const row = oid(id) ? await TaxDeclaration.findById(id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person || (!hr.isSelf(req, person) && !checks(req))) return {};
    return { row, person };
};

// @route   GET /api/admin/hr/declarations?year=
const listDeclarations = async (req, res) => {
    const year = Number(req.query.year) || thisYear();
    const own = await mine(req);
    const ownRow = own ? await TaxDeclaration.findOne({ employee: own._id, year }) : null;
    let waiting = [];
    if (checks(req)) {
        const ids = await Employee.find(await hr.employeeFilter(req)).distinct('_id');
        const rows = await TaxDeclaration.find({ employee: { $in: ids }, year, status: { $in: ['submitted', 'verified', 'rejected'] } }).populate('employee', 'name code user').sort({ updatedAt: -1 }).limit(500);
        waiting = rows.filter((r) => String(r.employee?.user || '') !== String(req.user._id)).map((r) => ({ ...safe(r), employeeName: r.employee?.name, code: r.employee?.code }));
    }
    res.json({ success: true, data: { year, canFile: Boolean(own), mine: ownRow ? safe(ownRow) : null, waiting } });
};
// @route   PUT /api/admin/hr/declarations   { year, items: [{ section, description, amount }] }
const saveDeclaration = async (req, res) => {
    const own = await mine(req);
    if (!own) return fail(res, 404, 'No employee record');
    const year = Number(req.body?.year) || thisYear();
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 40) : [];
    const row = (await TaxDeclaration.findOne({ employee: own._id, year })) || new TaxDeclaration({ employee: own._id, year });
    if (['submitted', 'verified'].includes(row.status)) return fail(res, 400, row.status === 'verified' ? 'This declaration is already verified' : 'It is with HR now. Ask HR to send it back to change it.');
    // Keep the proof already uploaded for an item that is still there.
    const before = new Map(row.items.map((i) => [String(i._id), i]));
    const kept = new Set();
    row.items = items.map((i) => {
        const old = before.get(String(i._id));
        if (old) kept.add(String(old._id));
        return { ...(old ? { _id: old._id, proofName: old.proofName, proofStored: old.proofStored } : {}), section: i.section, description: i.description, amount: i.amount };
    });
    await Promise.all([...before.values()].filter((i) => !kept.has(String(i._id))).map((i) => drop(i.proofStored)));
    row.status = 'draft';
    await row.save();
    return res.json({ success: true, data: safe(row) });
};
// @route   POST /api/admin/hr/declarations/:id/items/:item/proof   (multipart "file")
const uploadProof = async (req, res) => {
    const gone = () => drop(req.file?.filename);
    const { row, person } = await open(req, req.params.id);
    if (!req.file) return fail(res, 400, 'Choose a file');
    if (!row || !hr.isSelf(req, person) || ['submitted', 'verified'].includes(row.status)) { await gone(); return fail(res, 404, 'Not found'); }
    const item = row.items.id(req.params.item);
    if (!item) { await gone(); return fail(res, 404, 'Not found'); }
    await drop(item.proofStored);
    Object.assign(item, { proofStored: req.file.filename, proofName: req.file.originalname.slice(-150) });
    await row.save();
    return res.json({ success: true });
};
// @route   GET /api/admin/hr/declarations/:id/items/:item/proof
const downloadProof = async (req, res) => {
    const { row, person } = await open(req, req.params.id);
    const item = row?.items.id(req.params.item);
    if (!item?.proofStored) return fail(res, 404, 'Not found');
    const file = path.resolve(HR_DIR, path.basename(item.proofStored));
    if (!fs.existsSync(file)) return fail(res, 404, 'The file is missing on the server');
    if (!hr.isSelf(req, person)) await audit(req, 'view', 'tax proof', note(person, item.section));
    return res.download(file, item.proofName);
};
// @route   POST /api/admin/hr/declarations/:id/submit
const submitDeclaration = async (req, res) => {
    const { row, person } = await open(req, req.params.id);
    if (!row || !hr.isSelf(req, person)) return fail(res, 404, 'Not found');
    if (!['draft', 'rejected'].includes(row.status)) return fail(res, 400, 'It is already with HR');
    if (!row.items.length) return fail(res, 400, 'Add at least one item');
    row.status = 'submitted';
    await row.save();
    notify.toRole('hrm', 'sensitive', { branch: person.branch, except: req.user._id }, `Tax declaration from ${person.name}`, [`${row.items.length} item(s) for ${row.year}-${String(row.year + 1).slice(2)} are waiting to be checked.`], '/admin/hr/declarations');
    await audit(req, 'submit', 'tax declaration', note(person, `${row.year}`));
    return res.json({ success: true });
};
// @route   PATCH /api/admin/hr/declarations/:id   { status: verified | rejected | draft, note, verified: { itemId: amount } }
const decideDeclaration = async (req, res) => {
    const { row, person } = await open(req, req.params.id);
    if (!row || hr.isSelf(req, person) || !checks(req)) return fail(res, 404, 'Not found');
    const { status, note: text = '', verified = {} } = req.body || {};
    if (!['verified', 'rejected', 'draft'].includes(status)) return fail(res, 400, 'Invalid status');
    if (status !== 'draft' && row.status !== 'submitted') return fail(res, 400, 'Only a submitted declaration can be decided');
    if (status === 'verified') {
        row.items.forEach((i) => {
            const given = verified[String(i._id)];
            const amount = given === undefined ? i.amount : Number(given);
            i.verifiedAmount = Number.isFinite(amount) ? Math.min(Math.max(amount, 0), i.amount) : 0;
        });
        row.verifiedBy = req.user._id;
    }
    // "draft" sends a submitted or verified declaration back to the employee to change.
    row.status = status;
    row.note = String(text).slice(0, 300);
    await row.save();
    notify.toEmployee(person, `Your tax declaration was ${status === 'draft' ? 'sent back' : status}`, [row.note].filter(Boolean), '/admin/hr/declarations');
    await audit(req, status, 'tax declaration', note(person, `${row.year}`));
    return res.json({ success: true });
};

module.exports = { HR_DIR, listDeclarations, saveDeclaration, uploadProof, downloadProof, submitDeclaration, decideDeclaration };
