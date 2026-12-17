// Leave and attendance, for yourself and for the people your HR role reaches.
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const Branch = require('../models/Branch');
const { LeaveType, LeaveRequest, LeaveAdjustment, Attendance } = require('../models/Hr');
const { Roster } = require('../models/HrPlus');
const { audit } = require('../services/audit');
const { csvCell } = require('../utils/http');
const hr = require('../services/hr');
const notify = require('../services/notify');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const record = (e, what) => ({ id: e._id, label: `${e.code} ${e.name}: ${what}` });

const myEmployee = (req) => Employee.findOne({ user: req.user._id });

// The person acted on: yourself, or (for HR with the right permission) someone in your reach.
const target = async (req, id, permission) => {
    if (!id) return myEmployee(req);
    const employee = await hr.findEmployee(req, id);
    if (!employee) return null;
    return hr.isSelf(req, employee) || req.hr.includes(permission) ? employee : null;
};

const typesFor = (employee) => LeaveType.find({ active: true, branch: { $in: [null, employee.branch] } }).sort({ name: 1 });

// ---- Leave ----
// @route   GET /api/admin/hr/leave/summary?employee=&year=
const leaveSummary = async (req, res) => {
    const employee = await target(req, req.query.employee, 'view');
    if (!employee) return fail(res, 404, 'No employee record');
    const branch = await Branch.findById(employee.branch);
    const year = Number(req.query.year) || Number(hr.clock(branch.timezone).day.slice(0, 4));
    const types = await typesFor(employee);
    const [balances, requests] = await Promise.all([
        Promise.all(types.map(async (type) => ({ _id: type._id, name: type.name, paid: type.paid, ...(await hr.balance(employee, type, year)) }))),
        LeaveRequest.find({ employee: employee._id }).sort({ from: -1 }).limit(100).populate('type', 'name'),
    ]);
    res.json({ success: true, data: { year, today: hr.clock(branch.timezone).day, balances, requests } });
};

// @route   POST /api/admin/hr/leave
const applyLeave = async (req, res) => {
    const { employee: id, type: typeId, from, to = from, halfDay = false, reason = '' } = req.body || {};
    const employee = await target(req, id, 'edit');
    if (!employee) return fail(res, 404, 'No employee record');
    if (employee.status === 'exited') return fail(res, 400, 'This person has left');
    if (!hr.isDay(from) || !hr.isDay(to) || to < from) return fail(res, 400, 'Check the dates');
    if (from.slice(0, 4) !== to.slice(0, 4)) return fail(res, 400, 'Apply separately for each calendar year');
    if (halfDay && from !== to) return fail(res, 400, 'A half day is a single date');
    const type = (await typesFor(employee)).find((t) => String(t._id) === String(typeId));
    if (!type) return fail(res, 400, 'Choose a leave type');

    const branch = await Branch.findById(employee.branch);
    const days = await hr.leaveDays(branch, from, to, Boolean(halfDay));
    if (!days) return fail(res, 400, 'Those dates are all weekends or holidays');
    if (await LeaveRequest.exists({ employee: employee._id, status: { $in: ['pending', 'approved'] }, from: { $lte: to }, to: { $gte: from } })) {
        return fail(res, 409, 'Leave already exists for some of these dates');
    }
    const { left } = await hr.balance(employee, type, Number(from.slice(0, 4)));
    if (left !== null && days > left) return fail(res, 400, `Only ${left} day(s) of ${type.name} left`);

    const request = await LeaveRequest.create({ employee: employee._id, type: type._id, from, to, halfDay: Boolean(halfDay), days, reason });
    await audit(req, 'apply', 'leave', record(employee, `${type.name} ${from} to ${to} (${days})`));
    notify.toApprover(employee, `Leave request from ${employee.name}`, [`${type.name}, ${from} to ${to} (${days} day(s)) is waiting for approval.`]);
    res.status(201).json({ success: true, data: request });
};

// @route   GET /api/admin/hr/approvals   (what is waiting for this person)
const approvals = async (req, res) => {
    const employees = await Employee.find({ $and: [await hr.employeeFilter(req), { user: { $ne: req.user._id } }] }).select('name code');
    const byId = new Map(employees.map((e) => [String(e._id), e.name]));
    const ids = employees.map((e) => e._id);
    const [leave, attendance] = await Promise.all([
        LeaveRequest.find({ employee: { $in: ids }, status: 'pending' }).sort({ from: 1 }).populate('type', 'name').lean(),
        Attendance.find({ employee: { $in: ids }, request: { $ne: null } }).sort({ date: 1 }).lean(),
    ]);
    const named = (row) => ({ ...row, employeeName: byId.get(String(row.employee)) });
    res.json({ success: true, data: { leave: leave.map(named), attendance: attendance.map(named) } });
};

// Nobody decides their own request, whatever their role.
const decidable = async (req, res, employeeId) => {
    const employee = await hr.findEmployee(req, employeeId);
    if (!employee) fail(res, 404, 'Request not found');
    else if (hr.isSelf(req, employee)) fail(res, 403, 'Someone else has to decide your own request');
    else return employee;
    return null;
};

// @route   PATCH /api/admin/hr/leave/:id   { status: approved | rejected | cancelled }
const decideLeave = async (req, res) => {
    const { status, note = '' } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Request not found');
    const request = await LeaveRequest.findById(req.params.id).populate('type', 'name');
    if (!request) return fail(res, 404, 'Request not found');

    let employee;
    if (status === 'cancelled') {
        employee = await hr.findEmployee(req, request.employee);
        if (!employee || (!hr.isSelf(req, employee) && !req.hr.includes('edit'))) return fail(res, 404, 'Request not found');
        const branch = await Branch.findById(employee.branch);
        // Once approved leave has started, only HR can take it back.
        const own = hr.isSelf(req, employee);
        if (!['pending', 'approved'].includes(request.status)) return fail(res, 400, 'This request is already closed');
        if (own && request.status === 'approved' && request.from <= hr.clock(branch.timezone).day) return fail(res, 400, 'Ask HR to cancel leave that has started');
    } else if (['approved', 'rejected'].includes(status)) {
        if (!req.hr.includes('approve')) return fail(res, 403, 'You do not have permission for this action');
        employee = await decidable(req, res, request.employee);
        if (!employee) return undefined;
        if (request.status !== 'pending') return fail(res, 400, 'This request is already decided');
    } else return fail(res, 400, 'Invalid status');

    // Matching on the old status stops two people deciding the same request.
    const updated = await LeaveRequest.findOneAndUpdate(
        { _id: request._id, status: request.status },
        { status, decidedBy: req.user._id, decidedAt: new Date(), decisionNote: String(note).slice(0, 300) },
        { new: true }
    );
    if (!updated) return fail(res, 409, 'Someone else just changed this request');
    await audit(req, status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : 'cancel', 'leave', record(employee, `${request.type?.name} ${request.from} to ${request.to}`));
    if (!hr.isSelf(req, employee)) notify.toEmployee(employee, `Your leave was ${status}`, [`${request.type?.name}, ${request.from} to ${request.to}.`, updated.decisionNote].filter(Boolean));
    res.json({ success: true, data: updated });
};

// @route   POST /api/admin/hr/leave/adjust
const adjustLeave = async (req, res) => {
    const { employee: id, type, year, days, note } = req.body || {};
    const employee = id ? await hr.findEmployee(req, id) : null;
    if (!employee) return fail(res, 404, 'Employee not found');
    if (hr.isSelf(req, employee)) return fail(res, 403, 'Someone else has to change your own balance');
    if (!(await typesFor(employee)).some((t) => String(t._id) === String(type))) return fail(res, 400, 'Choose a leave type');
    if (!Number.isInteger(Number(year)) || !Number(days)) return fail(res, 400, 'Enter the year and the number of days');
    await LeaveAdjustment.create({ employee: employee._id, type, year, days, note });
    await audit(req, 'adjust', 'leave balance', record(employee, `${days} day(s) for ${year}. ${note || ''}`.trim()));
    res.status(201).json({ success: true });
};

// ---- Attendance ----
const monthOf = (value, fallback) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : fallback);

// @route   GET /api/admin/hr/attendance?employee=&month=YYYY-MM
const attendanceMonth = async (req, res) => {
    const employee = await target(req, req.query.employee, 'view');
    if (!employee) return fail(res, 404, 'No employee record');
    const branch = await Branch.findById(employee.branch);
    const now = hr.clock(branch.timezone);
    const month = monthOf(req.query.month, now.day.slice(0, 7));
    const days = await Attendance.find({ employee: employee._id, date: { $gte: `${month}-01`, $lte: `${month}-31` } }).sort({ date: -1 });
    const open = await Attendance.findOne({ employee: employee._id, in: { $ne: '' }, out: '', date: { $gte: hr.addDays(now.day, -1) } }).sort({ date: -1 });
    const today = await Attendance.findOne({ employee: employee._id, date: now.day });
    res.json({ success: true, data: { month, today: now.day, days, checkedIn: Boolean(open), doneToday: Boolean(today?.out) } });
};

// Metres between two points on the earth.
const distance = (a, b) => {
    const rad = (d) => (d * Math.PI) / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
// Inside the office network or near enough to the office; anywhere when neither is set.
const atOffice = (req, branch) => {
    const ips = branch.officeIps || [];
    const place = branch.officeLocation;
    const fenced = place?.radius > 0 && Number.isFinite(place.lat) && Number.isFinite(place.lng);
    if (!ips.length && !fenced) return true;
    if (ips.includes((req.ip || '').replace(/^::ffff:/, ''))) return true;
    const at = { lat: Number(req.body?.lat), lng: Number(req.body?.lng) };
    return fenced && req.body?.lat !== undefined && distance(place, at) <= place.radius;
};

// @route   POST /api/admin/hr/attendance/punch   (check in, or check out if already in)
const punch = async (req, res) => {
    const employee = await myEmployee(req);
    if (!employee || employee.status === 'exited') return fail(res, 404, 'No employee record');
    const branch = await Branch.findById(employee.branch);
    if (!atOffice(req, branch)) return fail(res, 403, 'Check in from the office: connect to the office network, or allow your location when you are there. Otherwise ask for an attendance correction.');
    const now = hr.clock(branch.timezone);
    // A shift that runs past midnight is closed on the day it started.
    const open = await Attendance.findOne({ employee: employee._id, in: { $ne: '' }, out: '', date: { $gte: hr.addDays(now.day, -1) } }).sort({ date: -1 });
    if (open) {
        open.out = now.time;
        await open.save();
        return res.json({ success: true, data: open });
    }
    if (await Attendance.exists({ employee: employee._id, date: now.day, in: { $ne: '' } })) return fail(res, 409, 'Attendance for today is already complete');
    const row = await Attendance.findOneAndUpdate(
        { employee: employee._id, date: now.day },
        { in: now.time, ...(await hr.marks(now.time, branch, employee, now.day)), source: 'self' },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, data: row });
};

const badTimes = (inTime, outTime) => !hr.isTime(inTime) || (Boolean(outTime) && !hr.isTime(outTime));

// @route   POST /api/admin/hr/attendance/correction   { date, in, out, reason }
const requestCorrection = async (req, res) => {
    const employee = await myEmployee(req);
    if (!employee || employee.status === 'exited') return fail(res, 404, 'No employee record');
    const { date, in: inTime, out: outTime = '', reason = '' } = req.body || {};
    const branch = await Branch.findById(employee.branch);
    if (!hr.isDay(date) || date > hr.clock(branch.timezone).day) return fail(res, 400, 'Choose a day up to today');
    if (badTimes(inTime, outTime)) return fail(res, 400, 'Enter the times as HH:MM');
    if (!String(reason).trim()) return fail(res, 400, 'Say why the record needs correcting');
    await Attendance.findOneAndUpdate(
        { employee: employee._id, date },
        { request: { in: inTime, out: outTime, reason: String(reason).slice(0, 300) } },
        { upsert: true, setDefaultsOnInsert: true }
    );
    notify.toApprover(employee, `Attendance correction from ${employee.name}`, [`A correction for ${date} is waiting for approval.`]);
    res.status(201).json({ success: true });
};

// @route   PATCH /api/admin/hr/attendance/:id   { approve: true | false }
const decideCorrection = async (req, res) => {
    const row = mongoose.isValidObjectId(req.params.id) ? await Attendance.findById(req.params.id) : null;
    if (!row?.request) return fail(res, 404, 'Request not found');
    const employee = await decidable(req, res, row.employee);
    if (!employee) return undefined;
    const approve = Boolean(req.body?.approve);
    const { in: inTime, out: outTime } = row.request;
    if (approve) {
        const branch = await Branch.findById(employee.branch);
        Object.assign(row, { in: inTime, out: outTime, ...(await hr.marks(inTime, branch, employee, row.date)), source: 'correction' });
    }
    row.request = null;
    await row.save();
    await audit(req, approve ? 'approve' : 'reject', 'attendance correction', record(employee, `${row.date} ${inTime} to ${outTime || '–'}`));
    res.json({ success: true });
};

// @route   PUT /api/admin/hr/attendance   { employee, date, in, out }   (entered by HR)
const markAttendance = async (req, res) => {
    const { employee: id, date, in: inTime, out: outTime = '' } = req.body || {};
    const employee = id ? await hr.findEmployee(req, id) : null;
    if (!employee) return fail(res, 404, 'Employee not found');
    if (hr.isSelf(req, employee)) return fail(res, 403, 'Use a correction request for your own attendance');
    if (!hr.isDay(date) || badTimes(inTime, outTime)) return fail(res, 400, 'Enter the date and times');
    const branch = await Branch.findById(employee.branch);
    if (date > hr.clock(branch.timezone).day) return fail(res, 400, 'Choose a day up to today');
    await Attendance.findOneAndUpdate(
        { employee: employee._id, date },
        { in: inTime, out: outTime, ...(await hr.marks(inTime, branch, employee, date)), source: 'hr', request: null },
        { upsert: true, setDefaultsOnInsert: true }
    );
    await audit(req, 'mark', 'attendance', record(employee, `${date} ${inTime} to ${outTime || '–'}`));
    res.json({ success: true });
};

// One row per employee, one mark per day: P present, L leave, ½ half day leave, H holiday, W weekend, A absent.
const buildRegister = async (req) => {
    const month = monthOf(req.query.month, new Date().toISOString().slice(0, 7));
    const first = `${month}-01`;
    const last = hr.addDays(`${hr.addDays(first, 32).slice(0, 7)}-01`, -1);
    const days = hr.eachDay(first, last);

    const filter = [await hr.employeeFilter(req), { $or: [{ status: { $ne: 'exited' } }, { exitedOn: { $gte: first } }] }];
    if (mongoose.isValidObjectId(req.query.branch)) filter.push({ branch: req.query.branch });
    const employees = await Employee.find({ $and: filter }).select('name code branch joinedOn exitedOn').sort({ name: 1 }).limit(1000);
    const ids = employees.map((e) => e._id);
    const [branches, attendance, leave] = await Promise.all([
        Branch.find(),
        Attendance.find({ employee: { $in: ids }, date: { $gte: first, $lte: last } }).lean(),
        LeaveRequest.find({ employee: { $in: ids }, status: 'approved', from: { $lte: last }, to: { $gte: first } }).lean(),
    ]);
    const holidays = new Map(await Promise.all(branches.map(async (b) => [String(b._id), await hr.holidaySet(b._id, first, last)])));
    const rostered = new Map((await Roster.find({ employee: { $in: ids }, date: { $gte: first, $lte: last } }).lean()).map((r) => [`${r.employee}:${r.date}`, r.shift ? 'work' : 'off']));
    const present = new Map(attendance.filter((a) => a.in).map((a) => [`${a.employee}:${a.date}`, a]));

    // Absence is only counted once a branch has started using attendance.
    const started = new Map(await Promise.all(branches.map(async (b) => {
        const staff = await Employee.find({ branch: b._id }).distinct('_id');
        const row = await Attendance.findOne({ employee: { $in: staff }, in: { $ne: '' } }).sort({ date: 1 }).select('date').lean();
        return [String(b._id), row?.date];
    })));

    const rows = employees.map((e) => {
        const branch = branches.find((b) => String(b._id) === String(e.branch));
        const today = hr.clock(branch.timezone).day;
        const totals = { present: 0, leave: 0, absent: 0, late: 0 };
        const marks = days.map((day) => {
            if ((e.joinedOn && day < e.joinedOn) || (e.exitedOn && day > e.exitedOn)) return '';
            const plan = rostered.get(`${e._id}:${day}`);
            const weekly = plan ? plan === 'off' : branch.weekend.includes(hr.weekday(day));
            const off = holidays.get(String(branch._id)).has(day) ? 'H' : weekly ? 'W' : '';
            const away = !off && leave.find((l) => String(l.employee) === String(e._id) && l.from <= day && l.to >= day);
            const here = present.get(`${e._id}:${day}`);
            if (here) {
                const half = away?.halfDay;
                totals.present += half ? 0.5 : 1;
                if (half) totals.leave += 0.5;
                if (here.late && !half) totals.late += 1;
                return half ? '½' : 'P';
            }
            if (away) {
                totals.leave += away.halfDay ? 0.5 : 1;
                return away.halfDay ? '½' : 'L';
            }
            if (off) return off;
            const since = started.get(String(branch._id));
            if (day >= today || !since || day < since) return '';
            totals.absent += 1;
            return 'A';
        });
        return { _id: e._id, code: e.code, name: e.name, marks, ...totals };
    });
    return { month, days, rows };
};

// @route   GET /api/admin/hr/register?month=&branch=
const register = async (req, res) => res.json({ success: true, data: await buildRegister(req) });

// @route   GET /api/admin/hr/register/export
const exportRegister = async (req, res) => {
    const { month, days, rows } = await buildRegister(req);
    const header = ['Code', 'Name', ...days.map((d) => d.slice(8)), 'Present', 'Leave', 'Absent', 'Late'];
    const lines = [header, ...rows.map((r) => [r.code, r.name, ...r.marks, r.present, r.leave, r.absent, r.late])];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-${month}.csv"`);
    res.send(`﻿${lines.map((line) => line.map(csvCell).join(',')).join('\r\n')}`);
};

module.exports = {
    leaveSummary, applyLeave, approvals, decideLeave, adjustLeave, attendanceMonth, punch,
    requestCorrection, decideCorrection, markAttendance, register, exportRegister,
};
