// Shared HR rules: dates, who may see whom, working days and leave balances.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { Holiday, LeaveAdjustment, LeaveRequest } = require('../models/Hr');
const { Shift, Roster } = require('../models/HrPlus');
const { teamIds } = require('./access');

const STARTING_BRANCHES = [
    { code: 'IN', name: 'Bengaluru', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] },
    { code: 'KW', name: 'Kuwait', country: 'KW', currency: 'KWD', timezone: 'Asia/Kuwait', weekend: [5, 6] },
];

const allBranches = async () => {
    if (!(await Branch.estimatedDocumentCount())) {
        await Branch.insertMany(STARTING_BRANCHES).catch((err) => { if (err.code !== 11000) throw err; });
    }
    return Branch.find().sort({ createdAt: 1, code: 1 });
};

// ---- Dates are "YYYY-MM-DD" strings, so a day never shifts between timezones. ----
const isDay = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value));
const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const eachDay = (from, to) => {
    const days = [];
    for (let d = from; d <= to && days.length < 400; d = addDays(d, 1)) days.push(d);
    return days;
};

// Today's date and time on the branch's own clock.
const clock = (timezone, now = new Date()) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]));
    return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};

const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const GRACE_MINUTES = 15;
const isLate = (time, branch, shift) => Boolean(time) && minutes(time) > minutes(shift?.start || branch?.shiftStart || '09:30') + (shift ? shift.grace : GRACE_MINUTES);

// The shift a person works on a day: the roster entry, else their usual shift. { off: true } for a rostered day off.
const shiftFor = async (employee, date) => {
    const entry = await Roster.findOne({ employee: employee._id, date }).lean();
    if (entry) return entry.shift ? (await Shift.findById(entry.shift).lean()) || null : { off: true };
    return employee.shift ? Shift.findById(employee.shift).lean() : null;
};

// What a check-in time means under the shift: late, and late enough to count as a half day.
const marks = async (time, branch, employee, date) => {
    const shift = await shiftFor(employee, date);
    const real = shift && !shift.off ? shift : null;
    return {
        late: isLate(time, branch, real),
        short: Boolean(real?.halfDayAfter && time && minutes(time) > minutes(real.start) + real.halfDayAfter),
    };
};

// ---- Visibility ----
// The employee records a person's HR role reaches. Their own record is always included.
const employeeFilter = async (req) => {
    const own = { user: req.user._id };
    if (!req.hr.length) return own;
    if (req.hrScope === 'all') return {};
    if (req.hrScope === 'branch') return req.user.branch ? { $or: [own, { branch: req.user.branch }] } : own;
    if (req.hrScope === 'team') return { user: { $in: (await teamIds(req.user._id)).map((id) => new mongoose.Types.ObjectId(id)) } };
    return own;
};

const findEmployee = async (req, id) => (mongoose.isValidObjectId(id)
    ? Employee.findOne({ $and: [{ _id: id }, await employeeFilter(req)] })
    : null);

const isSelf = (req, employee) => String(employee.user || '') === String(req.user._id);

// ---- Leave ----
const holidaySet = async (branch, from, to) =>
    new Set((await Holiday.find({ branch, date: { $gte: from, $lte: to } }).lean()).map((h) => h.date));

// Weekends and holidays inside a leave are not counted.
const leaveDays = async (branch, from, to, halfDay) => {
    const holidays = await holidaySet(branch._id, from, to);
    const working = eachDay(from, to).filter((d) => !branch.weekend.includes(weekday(d)) && !holidays.has(d));
    return halfDay && working.length ? 0.5 : working.length;
};

const sum = (rows) => rows.reduce((total, r) => total + r.days, 0);

// One leave type for one employee and year. Unused days of the year before carry over up to the type's limit.
const balance = async (employee, type, year) => {
    const [requests, adjustments] = await Promise.all([
        LeaveRequest.find({ employee: employee._id, type: type._id, status: { $in: ['approved', 'pending'] }, from: { $gte: `${year - 1}-01-01`, $lte: `${year}-12-31` } }).lean(),
        LeaveAdjustment.find({ employee: employee._id, type: type._id, year: { $in: [year - 1, year] } }).lean(),
    ]);
    const inYear = (y) => requests.filter((r) => r.from.startsWith(`${y}-`));
    const extra = (y) => sum(adjustments.filter((a) => a.year === y));

    const hadLastYear = type.createdAt.getUTCFullYear() < year && (!employee.joinedOn || employee.joinedOn < `${year}-01-01`);
    const carried = hadLastYear
        ? Math.min(type.carryForwardMax, Math.max(0, type.daysPerYear + extra(year - 1) - sum(inYear(year - 1))))
        : 0;
    const used = sum(inYear(year).filter((r) => r.status === 'approved'));
    const pending = sum(inYear(year).filter((r) => r.status === 'pending'));
    const entitled = type.daysPerYear + extra(year) + carried;
    return { entitled, carried, used, pending, left: type.paid ? entitled - used - pending : null };
};

module.exports = {
    allBranches, isDay, isTime, weekday, addDays, eachDay, clock, isLate, shiftFor, marks, employeeFilter, findEmployee, isSelf,
    holidaySet, leaveDays, balance,
};
