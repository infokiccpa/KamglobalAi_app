// Letters and certificates, policies to acknowledge, warnings, and birthdays and work anniversaries.
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const { Company } = require('../models/Finance');
const { SalaryStructure } = require('../models/Payroll');
const { Letter, Policy, PolicyAck, Warning } = require('../models/HrPlus');
const { audit } = require('../services/audit');
const { grantFor } = require('../services/access');
const hr = require('../services/hr');
const fin = require('../services/finance');
const notify = require('../services/notify');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const mine = (req) => Employee.findOne({ user: req.user._id });
const note = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });
const today = () => new Date().toISOString().slice(0, 10);

// ---- Letters ----
const LETTERS = {
    salary_certificate: { title: 'Salary certificate', text: `Date: {date}

TO WHOM IT MAY CONCERN

This is to certify that {name} (employee code {code}) is employed with {company} as {designation} in the {department} department, at our {branch} office, since {joining_date}.

The monthly gross salary is {salary}.

This certificate is issued at the request of the employee for {purpose}, and carries no liability for {company}.

For {company}


Authorised signatory` },
    employment: { title: 'Employment verification letter', text: `Date: {date}

TO WHOM IT MAY CONCERN

This is to confirm that {name} (employee code {code}) is employed with {company} as {designation} in the {department} department, at our {branch} office, since {joining_date}.

This letter is issued at the request of the employee for {purpose}.

For {company}


Authorised signatory` },
    experience: { title: 'Experience letter', text: `Date: {date}

TO WHOM IT MAY CONCERN

This is to certify that {name} (employee code {code}) worked with {company} as {designation} in the {department} department from {joining_date} to {last_day}.

We wish {name} success in the future.

For {company}


Authorised signatory` },
    relieving: { title: 'Relieving letter', text: `Date: {date}

Dear {name},

This is to confirm that your resignation has been accepted and that you are relieved from your duties as {designation} at {company} with effect from the close of business on {last_day}.

All dues have been settled as per company records. We thank you for your contribution and wish you well.

For {company}


Authorised signatory` },
    address_proof: { title: 'Address proof letter', text: `Date: {date}

TO WHOM IT MAY CONCERN

This is to certify that {name} (employee code {code}) is employed with {company} as {designation} and, as per our records, resides at:

{address}

This letter is issued at the request of the employee for {purpose}.

For {company}


Authorised signatory` },
};

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] || '__________' : whole));
const showDay = (value) => (value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

// The letter's wording with this person's details filled in. Salary only comes through for roles that may see pay.
const draftFor = async (req, letter, employee) => {
    await employee.populate('branch');
    const company = await Company.findOne({ branch: employee.branch?._id }).lean();
    let salary = '';
    if ((await grantFor(req.user.role, 'pay')).actions.includes('view')) {
        const s = await SalaryStructure.findOne({ employee: employee._id }).lean();
        const gross = (s?.components || []).filter((c) => c.type === 'earning').reduce((t, c) => t + c.amount, 0);
        if (gross) salary = `${employee.branch.currency} ${fin.fromMinor(gross, employee.branch.currency).toLocaleString('en-US')} per month`;
    }
    const values = {
        date: showDay(today()), name: employee.name, code: employee.code, designation: employee.designation, department: employee.department,
        branch: employee.branch?.name, joining_date: showDay(employee.joinedOn), last_day: showDay(employee.exitedOn),
        company: company?.legalName || 'KAM Global', address: employee.address, salary, purpose: letter.purpose,
    };
    return fill(LETTERS[letter.type].text, values);
};

const present = (row, extra = {}) => ({ ...row.toObject(), title: LETTERS[row.type].title, ...extra });

// @route   GET /api/admin/hr/letters
const listLetters = async (req, res) => {
    const own = await mine(req);
    const reach = req.hr.includes('edit') ? await Employee.find(await hr.employeeFilter(req)).distinct('_id') : [];
    const ids = [...reach, ...(own ? [own._id] : [])];
    const rows = await Letter.find({ employee: { $in: ids } }).sort({ createdAt: -1 }).limit(500).populate('employee', 'name code user');
    res.json({ success: true, data: { types: Object.entries(LETTERS).map(([key, v]) => ({ key, title: v.title })), canFile: Boolean(own), rows: rows.map((r) => present(r, { mine: String(r.employee?.user || '') === String(req.user._id) })) } });
};
// @route   POST /api/admin/hr/letters   { type, purpose, employee? }
const requestLetter = async (req, res) => {
    const { type, purpose = '', employee: id } = req.body || {};
    if (!LETTERS[type]) return fail(res, 400, 'Choose the letter');
    let person = await mine(req);
    if (id && (!person || String(person._id) !== String(id))) person = req.hr.includes('edit') && oid(id) ? await hr.findEmployee(req, id) : null;
    if (!person) return fail(res, 404, 'No employee record');
    if (await Letter.exists({ employee: person._id, type, status: 'requested' })) return fail(res, 409, 'This letter has already been asked for');
    const row = await Letter.create({ employee: person._id, type, purpose: String(purpose).slice(0, 200) });
    if (hr.isSelf(req, person)) notify.toRole('hrm', 'edit', { branch: person.branch, except: req.user._id }, `Letter asked for by ${person.name}`, [`${LETTERS[type].title}${purpose ? `, for ${purpose}` : ''}.`], '/admin/hr/letters');
    await audit(req, 'create', 'letter request', note(person, LETTERS[type].title));
    res.status(201).json({ success: true, data: row });
};
// @route   GET /api/admin/hr/letters/:id   (the wording: a draft for HR, the issued letter for the employee)
const getLetter = async (req, res) => {
    const row = oid(req.params.id) ? await Letter.findById(req.params.id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person) return fail(res, 404, 'Not found');
    const own = hr.isSelf(req, person);
    if (!own && !req.hr.includes('edit')) return fail(res, 404, 'Not found');
    if (row.status === 'issued') return res.json({ success: true, data: present(row, { text: row.body, employeeName: person.name }) });
    if (!req.hr.includes('edit')) return fail(res, 403, 'This letter has not been issued yet');
    return res.json({ success: true, data: present(row, { text: await draftFor(req, row, person), employeeName: person.name }) });
};
// @route   POST /api/admin/hr/letters/:id/issue   { text } | { decline: true, note }
const issueLetter = async (req, res) => {
    const row = oid(req.params.id) ? await Letter.findById(req.params.id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person) return fail(res, 404, 'Not found');
    if (row.status !== 'requested') return fail(res, 400, 'This letter is already dealt with');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to issue your own letter');
    if (req.body?.decline) {
        Object.assign(row, { status: 'declined', note: String(req.body.note || '').slice(0, 300) });
    } else {
        const text = String(req.body?.text || '').trim();
        if (!text || text.length > 8000) return fail(res, 400, 'Enter the letter');
        if (text.includes('__________')) return fail(res, 400, 'Fill in the blank lines before issuing');
        Object.assign(row, { status: 'issued', body: text, issuedBy: req.user._id, issuedOn: today(), reference: `${person.code}/${row.type.slice(0, 3).toUpperCase()}/${today().replace(/-/g, '')}` });
    }
    await row.save();
    notify.toEmployee(person, row.status === 'issued' ? `Your ${LETTERS[row.type].title.toLowerCase()} is ready` : 'Your letter request was declined', [row.note].filter(Boolean), '/admin/hr/letters');
    await audit(req, row.status === 'issued' ? 'issue' : 'decline', 'letter', note(person, LETTERS[row.type].title));
    return res.json({ success: true });
};

// ---- Policies ----
// @route   GET /api/admin/hr/policies
const listPolicies = async (req, res) => {
    const own = await mine(req);
    const manage = req.hr.includes('edit');
    const filter = manage ? {} : { active: true, branch: { $in: [null, own?.branch] } };
    const policies = await Policy.find(filter).sort({ title: 1 }).populate('branch', 'name').lean();
    const acks = own ? await PolicyAck.find({ employee: own._id, policy: { $in: policies.map((p) => p._id) } }).lean() : [];
    const staff = manage ? await Employee.find({ ...(await hr.employeeFilter(req)), status: { $ne: 'exited' } }).select('name code branch').lean() : [];
    const allAcks = manage ? await PolicyAck.find({ policy: { $in: policies.map((p) => p._id) } }).lean() : [];
    res.json({ success: true, data: { canFile: Boolean(own), manage, rows: policies.map((p) => {
        const done = acks.some((a) => String(a.policy) === String(p._id) && a.version === p.version);
        const out = { ...p, acknowledged: done };
        if (manage) {
            const audience = staff.filter((e) => !p.branch || String(e.branch) === String(p.branch._id));
            const signed = new Set(allAcks.filter((a) => String(a.policy) === String(p._id) && a.version === p.version).map((a) => String(a.employee)));
            Object.assign(out, { signed: audience.filter((e) => signed.has(String(e._id))).length, total: audience.length, pending: audience.filter((e) => !signed.has(String(e._id))).map((e) => `${e.name} (${e.code})`).slice(0, 200) });
        }
        return out;
    }) } });
};
// @route   POST|PATCH /api/admin/hr/policies(/:id)   { title, body, branch, active, again }
const savePolicy = async (req, res) => {
    let policy = new Policy();
    if (req.params.id) policy = oid(req.params.id) ? await Policy.findById(req.params.id) : null;
    if (!policy) return fail(res, 404, 'Not found');
    const wording = policy.body;
    ['title', 'body', 'active'].forEach((k) => { if (req.body?.[k] !== undefined) policy[k] = req.body[k]; });
    if (req.body?.branch !== undefined) policy.branch = req.body.branch && oid(req.body.branch) ? req.body.branch : null;
    // Changed wording that people must read again gets a new version, so earlier acknowledgements no longer count.
    if (req.params.id && req.body?.again && policy.body !== wording) policy.version += 1;
    await policy.save();
    await audit(req, req.params.id ? 'update' : 'create', 'policy', { id: policy._id, label: `${policy.title} v${policy.version}` });
    res.status(req.params.id ? 200 : 201).json({ success: true, data: policy });
};
// @route   POST /api/admin/hr/policies/:id/acknowledge
const acknowledgePolicy = async (req, res) => {
    const own = await mine(req);
    const policy = oid(req.params.id) ? await Policy.findOne({ _id: req.params.id, active: true }) : null;
    if (!own || !policy || (policy.branch && String(policy.branch) !== String(own.branch))) return fail(res, 404, 'Not found');
    await PolicyAck.updateOne({ policy: policy._id, employee: own._id, version: policy.version }, { $setOnInsert: { on: new Date() } }, { upsert: true });
    await audit(req, 'acknowledge', 'policy', note(own, `${policy.title} v${policy.version}`));
    res.json({ success: true });
};

// ---- Warnings ----
// @route   GET /api/admin/hr/warnings
const listWarnings = async (req, res) => {
    const own = await mine(req);
    const all = req.hr.includes('sensitive');
    const ids = all ? await Employee.find(await hr.employeeFilter(req)).distinct('_id') : own ? [own._id] : [];
    const rows = await Warning.find({ employee: { $in: ids } }).sort({ date: -1 }).limit(500).populate('employee', 'name code user').lean();
    res.json({ success: true, data: { manage: all && req.hr.includes('edit'), rows: rows.map((r) => ({ ...r, mine: String(r.employee?.user || '') === String(req.user._id) })) } });
};
// @route   POST /api/admin/hr/warnings   { employee, date, kind, subject, details }
const addWarning = async (req, res) => {
    const person = oid(req.body?.employee) ? await hr.findEmployee(req, req.body.employee) : null;
    if (!person) return fail(res, 404, 'Employee not found');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to record this');
    const { date = today(), kind = 'written', subject, details = '' } = req.body;
    const row = await Warning.create({ employee: person._id, date, kind, subject, details, issuedBy: req.user._id });
    notify.toEmployee(person, 'A record was added to your file', [`${row.subject}. Open it to read it and add your reply.`], '/admin/hr/warnings');
    await audit(req, 'create', 'warning', note(person, row.subject));
    res.status(201).json({ success: true, data: row });
};
// @route   PATCH /api/admin/hr/warnings/:id   { reply }   (the employee has seen it, and may answer)
const answerWarning = async (req, res) => {
    const row = oid(req.params.id) ? await Warning.findById(req.params.id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person || !hr.isSelf(req, person)) return fail(res, 404, 'Not found');
    row.seenOn = row.seenOn || today();
    if (req.body?.reply !== undefined) row.employeeReply = req.body.reply;
    await row.save();
    return res.json({ success: true });
};
// @route   DELETE /api/admin/hr/warnings/:id
const removeWarning = async (req, res) => {
    const row = oid(req.params.id) ? await Warning.findById(req.params.id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person) return fail(res, 404, 'Not found');
    await row.deleteOne();
    await audit(req, 'delete', 'warning', note(person, row.subject));
    return res.json({ success: true });
};

// ---- Birthdays and work anniversaries ----
// Names and days only, never the year of birth. Employees see their own branch; HR sees everyone in reach.
// @route   GET /api/admin/hr/celebrations?days=30
const celebrations = async (req, res) => {
    const own = await mine(req);
    const filter = req.hr.length ? await hr.employeeFilter(req) : own ? { branch: own.branch } : { _id: null };
    const staff = await Employee.find({ $and: [filter, { status: { $ne: 'exited' } }] }).select('name dob joinedOn').lean();
    const span = Math.min(Math.max(Number(req.query.days) || 30, 1), 90);
    const start = today();
    const out = { birthdays: [], anniversaries: [] };
    const next = (iso) => {
        // The coming date for a month and day, in this year or the next. 29 February falls on 1 March in other years.
        for (const year of [Number(start.slice(0, 4)), Number(start.slice(0, 4)) + 1]) {
            let date = `${year}-${iso.slice(5)}`;
            if (!hr.isDay(date)) date = `${year}-03-01`;
            if (date >= start) return date;
        }
        return null;
    };
    const within = (date) => date && date <= hr.addDays(start, span);
    staff.forEach((e) => {
        const birthday = e.dob && next(e.dob);
        if (within(birthday)) out.birthdays.push({ name: e.name, date: birthday });
        const anniversary = e.joinedOn && next(e.joinedOn);
        const years = anniversary ? Number(anniversary.slice(0, 4)) - Number(e.joinedOn.slice(0, 4)) : 0;
        if (within(anniversary) && years > 0) out.anniversaries.push({ name: e.name, date: anniversary, years });
    });
    ['birthdays', 'anniversaries'].forEach((k) => out[k].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)));
    res.json({ success: true, data: out });
};

module.exports = {
    listLetters, requestLetter, getLetter, issueLetter, listPolicies, savePolicy, acknowledgePolicy,
    listWarnings, addWarning, answerWarning, removeWarning, celebrations,
};
