// Skills, 360° feedback and the manpower plan.
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const Job = require('../models/Job');
const Requisition = require('../models/Requisition');
const { Skill, EmployeeSkill, Feedback, Headcount } = require('../models/HrPlus');
const { audit } = require('../services/audit');
const hr = require('../services/hr');
const notify = require('../services/notify');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const mine = (req) => Employee.findOne({ user: req.user._id });
const note = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });

// ---- Skills ----
// @route   GET /api/admin/hr/skills
const skillMatrix = async (req, res) => {
    const own = await mine(req);
    const manage = req.hr.includes('edit');
    const staff = await Employee.find({ $and: [manage || req.hr.includes('view') ? await hr.employeeFilter(req) : { _id: own?._id }, { status: { $ne: 'exited' } }] }).select('name code department').sort({ name: 1 }).limit(300).lean();
    const [skills, ratings] = await Promise.all([Skill.find().sort({ category: 1, name: 1 }).lean(), EmployeeSkill.find({ employee: { $in: staff.map((e) => e._id) } }).lean()]);
    const by = new Map();
    ratings.forEach((r) => by.set(`${r.employee}:${r.skill}`, { level: r.level, selfLevel: r.selfLevel }));
    res.json({ success: true, data: {
        manage, ownId: own ? String(own._id) : '', skills,
        rows: staff.map((e) => ({ _id: e._id, name: e.name, code: e.code, department: e.department, levels: Object.fromEntries(skills.map((s) => [s._id, by.get(`${e._id}:${s._id}`) || { level: 0, selfLevel: 0 }])) })),
    } });
};
// @route   POST /api/admin/hr/skills   { name, category }
const addSkill = async (req, res) => {
    const skill = await Skill.create({ name: req.body?.name, category: req.body?.category });
    await audit(req, 'create', 'skill', { id: skill._id, label: skill.name });
    res.status(201).json({ success: true, data: skill });
};
// @route   DELETE /api/admin/hr/skills/:id
const removeSkill = async (req, res) => {
    const skill = oid(req.params.id) ? await Skill.findById(req.params.id) : null;
    if (!skill) return fail(res, 404, 'Not found');
    await Promise.all([skill.deleteOne(), EmployeeSkill.deleteMany({ skill: skill._id })]);
    await audit(req, 'delete', 'skill', { id: skill._id, label: skill.name });
    return res.json({ success: true });
};
// @route   PUT /api/admin/hr/skills/rate   { employee, skill, level }   (your own is a self rating; another person's needs HR rights)
const rateSkill = async (req, res) => {
    const level = Number(req.body?.level);
    if (!Number.isInteger(level) || level < 0 || level > 5) return fail(res, 400, 'Level is 0 to 5');
    const person = oid(req.body?.employee) ? await hr.findEmployee(req, req.body.employee) : null;
    const skill = oid(req.body?.skill) ? await Skill.findById(req.body.skill) : null;
    if (!person || !skill) return fail(res, 404, 'Not found');
    const own = hr.isSelf(req, person);
    if (!own && !req.hr.includes('edit')) return fail(res, 403, 'You do not have permission for this action');
    await EmployeeSkill.updateOne({ employee: person._id, skill: skill._id }, { $set: own ? { selfLevel: level } : { level, ratedBy: req.user._id } }, { upsert: true });
    return res.json({ success: true });
};

// ---- 360° feedback ----
const QUESTIONS = ['Communication', 'Teamwork', 'Quality of work', 'Ownership and initiative', 'Reliability', 'Leadership and helping others'];
const MIN_GROUP = 2;
const present = (round) => ({ _id: round._id, title: round.title, status: round.status, employee: round.employee });

// Averages by group. A group with too few answers is not shown, so nobody can tell who said what; the manager and the person's own answer are one person each, so they are shown as they are.
const results = (round) => {
    const groups = {};
    round.answers.forEach((a) => { (groups[a.relation] ||= []).push(a); });
    return {
        questions: QUESTIONS,
        groups: Object.entries(groups).map(([relation, list]) => {
            const single = relation === 'self' || relation === 'manager';
            if (!single && list.length < MIN_GROUP) return { relation, count: list.length, hidden: true };
            return {
                relation, count: list.length,
                averages: QUESTIONS.map((_, i) => Math.round((list.reduce((t, a) => t + (a.ratings[i] || 0), 0) / list.length) * 10) / 10),
                strengths: single || list.length >= MIN_GROUP ? list.map((a) => a.strengths).filter(Boolean) : [],
                improve: single || list.length >= MIN_GROUP ? list.map((a) => a.improve).filter(Boolean) : [],
            };
        }),
    };
};

// @route   GET /api/admin/hr/feedback
const listFeedback = async (req, res) => {
    const own = await mine(req);
    const manage = req.hr.includes('approve');
    const reach = manage ? await Employee.find(await hr.employeeFilter(req)).distinct('_id') : [];
    const parts = [...(own ? [{ 'raters.employee': own._id }, { employee: own._id }] : []), ...(manage ? [{ employee: { $in: reach } }] : [])];
    const rounds = parts.length === 0 ? [] : await Feedback.find({ $or: parts }).sort({ createdAt: -1 }).limit(300).populate('employee', 'name code');
    const toGive = rounds.filter((r) => r.status === 'open' && r.raters.some((x) => String(x.employee) === String(own?._id) && !x.done)).map((r) => ({ ...present(r), relation: r.raters.find((x) => String(x.employee) === String(own?._id)).relation }));
    const about = rounds.filter((r) => own && String(r.employee?._id) === String(own._id) && r.status === 'closed').map((r) => ({ ...present(r), results: results(r) }));
    const handled = manage ? rounds.filter((r) => r.employee && String(r.employee._id) !== String(own?._id)).map((r) => ({ ...present(r), done: r.raters.filter((x) => x.done).length, total: r.raters.length, results: r.status === 'closed' ? results(r) : null })) : [];
    res.json({ success: true, data: { questions: QUESTIONS, minGroup: MIN_GROUP, toGive, about, handled, manage } });
};
// @route   POST /api/admin/hr/feedback   { employee, title, raters: [{ employee, relation }] }
const startFeedback = async (req, res) => {
    const person = oid(req.body?.employee) ? await hr.findEmployee(req, req.body.employee) : null;
    if (!person) return fail(res, 404, 'Employee not found');
    const wanted = Array.isArray(req.body?.raters) ? req.body.raters.slice(0, 30) : [];
    const staff = await Employee.find({ _id: { $in: wanted.map((r) => r.employee).filter(oid) }, status: { $ne: 'exited' }, user: { $ne: null } }).select('name user');
    const known = new Map(staff.map((e) => [String(e._id), e]));
    const raters = [];
    wanted.forEach((r) => {
        const rater = known.get(String(r.employee));
        const relation = ['manager', 'peer', 'report', 'self'].includes(r.relation) ? r.relation : 'peer';
        if (rater && !raters.some((x) => String(x.employee) === String(rater._id))) raters.push({ employee: rater._id, relation: String(rater._id) === String(person._id) ? 'self' : relation });
    });
    if (raters.length < 2) return fail(res, 400, 'Choose at least two people with logins to give feedback');
    const round = await Feedback.create({ employee: person._id, title: req.body.title, raters, createdBy: req.user._id });
    staff.forEach((e) => notify.toUser(e.user, `Feedback asked for: ${person.name}`, [`${round.title}. It takes about five minutes and your answer is not shown by name.`], '/admin/hr/feedback'));
    await audit(req, 'create', '360 feedback round', note(person, round.title));
    return res.status(201).json({ success: true, data: round });
};
// @route   POST /api/admin/hr/feedback/:id/respond   { ratings: [1-5 each], strengths, improve }
const respondFeedback = async (req, res) => {
    const own = await mine(req);
    const round = oid(req.params.id) ? await Feedback.findById(req.params.id) : null;
    const slot = own && round?.raters.find((r) => String(r.employee) === String(own._id));
    if (!slot) return fail(res, 404, 'Not found');
    if (round.status !== 'open' || slot.done) return fail(res, 400, 'You have already answered, or the round is closed');
    const ratings = Array.isArray(req.body?.ratings) ? req.body.ratings.map(Number) : [];
    if (ratings.length !== QUESTIONS.length || ratings.some((n) => !Number.isInteger(n) || n < 1 || n > 5)) return fail(res, 400, 'Rate every question from 1 to 5');
    // The mark that you answered and the answer itself are saved apart, in one step, so neither can be matched to the other later.
    const claimed = await Feedback.findOneAndUpdate({ _id: round._id, status: 'open', raters: { $elemMatch: { employee: own._id, done: false } } },
        { $set: { 'raters.$.done': true }, $push: { answers: { relation: slot.relation, ratings, strengths: String(req.body?.strengths || '').slice(0, 1000), improve: String(req.body?.improve || '').slice(0, 1000) } } });
    if (!claimed) return fail(res, 409, 'You have already answered');
    return res.json({ success: true });
};
// @route   POST /api/admin/hr/feedback/:id/close
const closeFeedback = async (req, res) => {
    const round = oid(req.params.id) ? await Feedback.findById(req.params.id).populate('employee') : null;
    const person = round ? await hr.findEmployee(req, round.employee._id) : null;
    if (!round || !person) return fail(res, 404, 'Not found');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to close your own round');
    if (round.status === 'closed') return fail(res, 400, 'Already closed');
    round.status = 'closed';
    await round.save();
    notify.toEmployee(person, 'Your 360° feedback is ready', [`${round.title}: open it to see the results.`], '/admin/hr/feedback');
    await audit(req, 'close', '360 feedback round', note(person, round.title));
    return res.json({ success: true });
};

// ---- Manpower plan ----
// @route   GET /api/admin/hr/manpower
const manpower = async (req, res) => {
    const branches = await hr.allBranches();
    const staff = await Employee.find({ $and: [await hr.employeeFilter(req), { status: { $ne: 'exited' } }] }).select('branch department').lean();
    const plan = await Headcount.find().lean();
    const requests = await Requisition.find({ status: 'approved', job: { $ne: null } }).select('department vacancies job').lean();
    const open = new Set((await Job.find({ _id: { $in: requests.map((r) => r.job) }, status: 'published' }).select('_id').lean()).map((j) => String(j._id)));
    const hiring = new Map();
    requests.filter((r) => open.has(String(r.job))).forEach((r) => hiring.set(r.department || '', (hiring.get(r.department || '') || 0) + r.vacancies));
    const key = (b, d) => `${b}:${d || ''}`;
    const actual = new Map();
    staff.forEach((e) => actual.set(key(e.branch, e.department), (actual.get(key(e.branch, e.department)) || 0) + 1));
    const keys = new Set([...plan.map((p) => key(p.branch, p.department)), ...actual.keys()]);
    const rows = [...keys].map((k) => {
        const [branch, department] = [k.split(':')[0], k.slice(k.indexOf(':') + 1)];
        const planned = plan.find((p) => key(p.branch, p.department) === k);
        const have = actual.get(k) || 0;
        return { branch, department, budgeted: planned ? planned.budgeted : null, actual: have, gap: planned ? planned.budgeted - have : null, hiring: hiring.get(department) || 0 };
    }).sort((a, b) => a.branch.localeCompare(b.branch) || a.department.localeCompare(b.department));
    res.json({ success: true, data: { branches: branches.map((b) => ({ _id: b._id, name: b.name })), rows } });
};
// @route   PUT /api/admin/hr/manpower   { rows: [{ branch, department, budgeted }] }   (replaces the plan)
const savePlan = async (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 500) : [];
    const docs = rows.filter((r) => r.budgeted !== '' && r.budgeted !== null && r.budgeted !== undefined).map((r) => new Headcount({ branch: r.branch, department: r.department, budgeted: r.budgeted }));
    await Promise.all(docs.map((d) => d.validate()));
    if (new Set(docs.map((d) => `${d.branch}:${d.department}`)).size !== docs.length) return fail(res, 400, 'Each department appears once per branch');
    await Headcount.deleteMany({});
    await Headcount.insertMany(docs);
    await audit(req, 'update', 'manpower plan', { label: `${docs.length} line(s)` });
    return res.json({ success: true });
};

module.exports = { skillMatrix, addSkill, removeSkill, rateSkill, listFeedback, startFeedback, respondFeedback, closeFeedback, manpower, savePlan };
