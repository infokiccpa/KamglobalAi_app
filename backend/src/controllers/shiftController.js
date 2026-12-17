// Shifts, the roster, and overtime (paid with salary or taken as a day off).
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { LeaveType, LeaveAdjustment } = require('../models/Hr');
const { Shift, Roster, Overtime } = require('../models/HrPlus');
const { audit } = require('../services/audit');
const hr = require('../services/hr');
const notify = require('../services/notify');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const note = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });
const monthOf = (value) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(String(value)) ? value : new Date().toISOString().slice(0, 7));
const lastOf = (month) => hr.addDays(`${hr.addDays(`${month}-01`, 32).slice(0, 7)}-01`, -1);
// Comp-off is counted in half days, from an eight hour day.
const COMP_DAY_HOURS = 8;

// ---- Shifts ----
const FIELDS = ['name', 'branch', 'start', 'end', 'grace', 'halfDayAfter', 'active'];
// @route   GET /api/admin/hr/shifts
const listShifts = async (req, res) => {
    const filter = req.hrScope === 'all' ? {} : { branch: req.user.branch || new mongoose.Types.ObjectId() };
    res.json({ success: true, data: await Shift.find(filter).sort({ name: 1 }).populate('branch', 'name') });
};
// @route   POST|PATCH /api/admin/hr/shifts(/:id)
const saveShift = async (req, res) => {
    let shift = new Shift();
    if (req.params.id) shift = oid(req.params.id) ? await Shift.findById(req.params.id) : null;
    if (!shift) return fail(res, 404, 'Not found');
    FIELDS.forEach((k) => { if (req.body?.[k] !== undefined) shift[k] = req.body[k]; });
    if (!oid(shift.branch) || !(await Branch.exists({ _id: shift.branch }))) return fail(res, 400, 'Choose a branch');
    await shift.validate();
    if (shift.start === shift.end) return fail(res, 400, 'The shift must end at a different time than it starts');
    await shift.save();
    await audit(req, req.params.id ? 'update' : 'create', 'shift', { id: shift._id, label: shift.name });
    res.status(req.params.id ? 200 : 201).json({ success: true, data: shift });
};
// @route   PUT /api/admin/hr/shifts/assign   { employees: [id], shift: id | null }
const assignShift = async (req, res) => {
    const ids = Array.isArray(req.body?.employees) ? req.body.employees.filter(oid).slice(0, 500) : [];
    const shift = req.body?.shift ? (oid(req.body.shift) ? await Shift.findById(req.body.shift) : null) : null;
    if (req.body?.shift && !shift) return fail(res, 400, 'Choose a shift');
    if (!ids.length) return fail(res, 400, 'Choose at least one employee');
    const staff = await Employee.find({ $and: [{ _id: { $in: ids } }, await hr.employeeFilter(req)] }).select('_id branch');
    const ok = staff.filter((e) => !shift || String(e.branch) === String(shift.branch));
    await Employee.updateMany({ _id: { $in: ok.map((e) => e._id) } }, { shift: shift?._id || null });
    await audit(req, 'assign', 'shift', { label: `${shift?.name || 'none'}: ${ok.length} employee(s)` });
    res.json({ success: true, data: { changed: ok.length, skipped: ids.length - ok.length } });
};

// ---- Roster ----
// @route   GET /api/admin/hr/roster?month=&branch=
const getRoster = async (req, res) => {
    const month = monthOf(req.query.month);
    const [first, last] = [`${month}-01`, lastOf(month)];
    const filter = [await hr.employeeFilter(req), { status: { $ne: 'exited' } }];
    if (oid(req.query.branch)) filter.push({ branch: req.query.branch });
    const staff = await Employee.find({ $and: filter }).select('name code branch shift').sort({ name: 1 }).limit(500);
    const [entries, shifts] = await Promise.all([
        Roster.find({ employee: { $in: staff.map((e) => e._id) }, date: { $gte: first, $lte: last } }).lean(),
        Shift.find({ active: true }).select('name start end branch').lean(),
    ]);
    const byPerson = new Map();
    entries.forEach((r) => {
        byPerson.set(String(r.employee), { ...(byPerson.get(String(r.employee)) || {}), [r.date]: r.shift ? String(r.shift) : 'off' });
    });
    res.json({ success: true, data: {
        month, days: hr.eachDay(first, last), shifts,
        rows: staff.map((e) => ({ _id: e._id, code: e.code, name: e.name, branch: e.branch, shift: e.shift ? String(e.shift) : '', entries: byPerson.get(String(e._id)) || {} })),
    } });
};
// @route   PUT /api/admin/hr/roster   { employees: [id], from, to, shift: id | 'off' | null }   (null = back to the usual shift)
const setRoster = async (req, res) => {
    const { from, to, shift } = req.body || {};
    const ids = Array.isArray(req.body?.employees) ? req.body.employees.filter(oid).slice(0, 500) : [];
    if (!hr.isDay(from) || !hr.isDay(to) || to < from) return fail(res, 400, 'Choose the dates');
    const days = hr.eachDay(from, to);
    if (days.length > 62 || days.at(-1) !== to) return fail(res, 400, 'Set at most two months at a time');
    let chosen = null;
    if (shift && shift !== 'off') {
        chosen = oid(shift) ? await Shift.findById(shift) : null;
        if (!chosen) return fail(res, 400, 'Choose a shift');
    } else if (shift !== 'off' && shift !== null) return fail(res, 400, 'Choose a shift');
    const staff = await Employee.find({ $and: [{ _id: { $in: ids } }, await hr.employeeFilter(req), { status: { $ne: 'exited' } }] }).select('_id branch');
    const ok = staff.filter((e) => !chosen || String(e.branch) === String(chosen.branch));
    if (!ok.length) return fail(res, 400, 'Choose at least one employee of the shift’s branch');
    if (shift === null) {
        await Roster.deleteMany({ employee: { $in: ok.map((e) => e._id) }, date: { $gte: from, $lte: to } });
    } else {
        await Roster.bulkWrite(ok.flatMap((e) => days.map((date) => ({
            updateOne: { filter: { employee: e._id, date }, update: { $set: { shift: chosen?._id || null } }, upsert: true },
        }))));
    }
    await audit(req, 'update', 'roster', { label: `${ok.length} employee(s), ${from} to ${to}` });
    res.json({ success: true, data: { changed: ok.length } });
};

// ---- Overtime ----
const compOffType = async () => (await LeaveType.findOne({ name: 'Comp off', branch: null }))
    || LeaveType.create({ name: 'Comp off', branch: null, daysPerYear: 0, paid: true, carryForwardMax: 0 });

// @route   GET /api/admin/hr/overtime?month=
const listOvertime = async (req, res) => {
    const month = monthOf(req.query.month);
    const own = await Employee.findOne({ user: req.user._id }).select('_id');
    const reach = await Employee.find(await hr.employeeFilter(req)).select('_id');
    const ids = req.hr.length ? reach.map((e) => e._id) : own ? [own._id] : [];
    const rows = await Overtime.find({ employee: { $in: ids }, date: { $gte: `${month}-01`, $lte: lastOf(month) } })
        .sort({ date: -1 }).limit(1000).populate('employee', 'name code user').lean();
    const data = rows.map((r) => ({ ...r, mine: String(r.employee?.user || '') === String(req.user._id) }));
    const waiting = req.hr.includes('approve')
        ? (await Overtime.find({ employee: { $in: ids }, status: 'pending' }).sort({ date: 1 }).populate('employee', 'name code user').lean())
            .filter((r) => String(r.employee?.user || '') !== String(req.user._id))
        : [];
    res.json({ success: true, data: { month, rows: data, waiting, canFile: Boolean(own) } });
};
// @route   POST /api/admin/hr/overtime   { date, hours, reason, payout, employee? }
const addOvertime = async (req, res) => {
    const { date, hours, reason = '', payout = 'pay', employee: id } = req.body || {};
    let person = await Employee.findOne({ user: req.user._id });
    if (id && (!person || String(person._id) !== String(id))) {
        person = req.hr.includes('edit') && oid(id) ? await hr.findEmployee(req, id) : null;
    }
    if (!person || person.status === 'exited') return fail(res, 404, 'No employee record');
    const branch = await Branch.findById(person.branch);
    if (!hr.isDay(date) || date > hr.clock(branch.timezone).day) return fail(res, 400, 'Choose a day up to today');
    const amount = Number(hours);
    if (!(amount >= 0.25 && amount <= 16)) return fail(res, 400, 'Enter the hours, between 0.25 and 16');
    if (!['pay', 'compoff'].includes(payout)) return fail(res, 400, 'Choose pay or comp-off');
    if (payout === 'compoff' && amount < COMP_DAY_HOURS / 2) return fail(res, 400, `Comp-off needs at least ${COMP_DAY_HOURS / 2} hours`);
    if (await Overtime.exists({ employee: person._id, date, status: { $in: ['pending', 'approved'] } })) return fail(res, 409, 'Overtime for this day is already filed');
    const row = await Overtime.create({ employee: person._id, date, hours: amount, reason: String(reason).slice(0, 300), payout });
    notify.toApprover(person, `Overtime from ${person.name}`, [`${amount} hour(s) on ${date} are waiting for approval.`]);
    await audit(req, 'create', 'overtime', note(person, `${date}, ${amount} h`));
    res.status(201).json({ success: true, data: row });
};
// @route   PATCH /api/admin/hr/overtime/:id   { status: approved | rejected | cancelled, note }
const decideOvertime = async (req, res) => {
    const row = oid(req.params.id) ? await Overtime.findById(req.params.id) : null;
    const person = row ? await hr.findEmployee(req, row.employee) : null;
    if (!row || !person) return fail(res, 404, 'Request not found');
    const { status, note: text = '' } = req.body || {};
    if (status === 'cancelled') {
        if (!hr.isSelf(req, person) && !req.hr.includes('edit')) return fail(res, 404, 'Request not found');
        if (row.status !== 'pending') return fail(res, 400, 'This request is already decided');
        await row.deleteOne();
        return res.json({ success: true });
    }
    if (!['approved', 'rejected'].includes(status)) return fail(res, 400, 'Invalid status');
    if (!req.hr.includes('approve')) return fail(res, 403, 'You do not have permission for this action');
    if (hr.isSelf(req, person)) return fail(res, 403, 'Someone else has to decide your own request');
    const claimed = await Overtime.findOneAndUpdate({ _id: row._id, status: 'pending' }, { status, decidedBy: req.user._id, decisionNote: String(text).slice(0, 300) }, { new: true });
    if (!claimed) return fail(res, 409, 'Someone else just decided this request');
    if (status === 'approved' && claimed.payout === 'compoff') {
        const days = Math.floor((claimed.hours / COMP_DAY_HOURS) * 2) / 2;
        const type = await compOffType();
        await LeaveAdjustment.create({ employee: person._id, type: type._id, year: Number(claimed.date.slice(0, 4)), days, note: `Overtime on ${claimed.date}` });
        await Overtime.updateOne({ _id: claimed._id }, { compOffDays: days });
    }
    notify.toEmployee(person, `Your overtime was ${status}`, [`${claimed.hours} hour(s) on ${claimed.date}.`, claimed.decisionNote].filter(Boolean));
    await audit(req, status === 'approved' ? 'approve' : 'reject', 'overtime', note(person, `${claimed.date}, ${claimed.hours} h`));
    return res.json({ success: true });
};

module.exports = { listShifts, saveShift, assignShift, getRoster, setRoster, listOvertime, addOvertime, decideOvertime };
