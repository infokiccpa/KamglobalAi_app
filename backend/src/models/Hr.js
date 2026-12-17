const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;
const employee = { type: ObjectId, ref: 'Employee', required: true, index: true };
const day = { type: String, required: true, match: [/^\d{4}-\d{2}-\d{2}$/, 'Use a date'] };

const DOCUMENT_TYPES = ['passport', 'civil_id', 'visa', 'contract', 'id_proof', 'certificate', 'other'];

const documentSchema = new mongoose.Schema({
    employee,
    type: { type: String, enum: DOCUMENT_TYPES, default: 'other' },
    title: { type: String, required: [true, 'Give the document a title'], trim: true, maxlength: 120 },
    expiresOn: { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'Use a date'] },
    remindedFor: { type: String, default: '' },
    // Progress of renewing a document that is about to expire.
    renewalStatus: { type: String, enum: ['', 'started', 'submitted'], default: '' },
    renewalNote: { type: String, trim: true, maxlength: 300, default: '' },
    storedName: { type: String, required: true },
    originalName: { type: String, required: true },
}, { timestamps: true });

const holidaySchema = new mongoose.Schema({
    branch: { type: ObjectId, ref: 'Branch', required: true },
    date: day,
    name: { type: String, required: [true, 'Name the holiday'], trim: true, maxlength: 80 },
});
holidaySchema.index({ branch: 1, date: 1 }, { unique: true });

const leaveTypeSchema = new mongoose.Schema({
    name: { type: String, required: [true, 'Name the leave type'], trim: true, maxlength: 60 },
    // Empty = offered in every branch.
    branch: { type: ObjectId, ref: 'Branch', default: null },
    daysPerYear: { type: Number, min: 0, max: 366, default: 0 },
    // Unpaid leave has no balance to run out of.
    paid: { type: Boolean, default: true },
    carryForwardMax: { type: Number, min: 0, max: 366, default: 0 },
    active: { type: Boolean, default: true },
}, { timestamps: true });

// Opening balances and corrections, in days (may be negative).
const adjustmentSchema = new mongoose.Schema({
    employee,
    type: { type: ObjectId, ref: 'LeaveType', required: true },
    year: { type: Number, required: true },
    days: { type: Number, required: true, min: -366, max: 366 },
    note: { type: String, trim: true, maxlength: 300, default: '' },
}, { timestamps: true });

const requestSchema = new mongoose.Schema({
    employee,
    type: { type: ObjectId, ref: 'LeaveType', required: true },
    from: day,
    to: day,
    halfDay: { type: Boolean, default: false },
    days: { type: Number, required: true },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending', index: true },
    decidedBy: { type: ObjectId, ref: 'User' },
    decidedAt: Date,
    decisionNote: { type: String, trim: true, maxlength: 300, default: '' },
}, { timestamps: true });

// Times are "HH:MM" on the clock of the employee's branch.
const attendanceSchema = new mongoose.Schema({
    employee,
    date: day,
    in: { type: String, default: '' },
    out: { type: String, default: '' },
    late: { type: Boolean, default: false },
    // Arrived so late that the shift counts it as a half day.
    short: { type: Boolean, default: false },
    source: { type: String, enum: ['self', 'hr', 'correction', 'import'], default: 'self' },
    // A correction the employee has asked for and nobody has decided yet.
    request: {
        type: new mongoose.Schema({ in: String, out: String, reason: { type: String, maxlength: 300 } }, { _id: false }),
        default: null,
    },
}, { timestamps: true });
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

const DEFAULT_ONBOARDING = [
    'Signed offer letter received', 'ID documents uploaded', 'Bank details entered',
    'Login account created', 'Email account set up', 'Laptop and access card issued',
];
// Words in {braces} are filled in for each person. HR should have the wording checked before using it.
const DEFAULT_OFFER = `Date: {date}

Dear {name},

Offer of employment

We are pleased to offer you the position of {designation} at {company}, based at our {branch} office. Your date of joining will be {joining_date}.

Your salary will be {salary}.

Your leave, working hours and other terms follow company policy and the law that applies at your place of work.

Please confirm your acceptance by signing a copy of this letter and returning it to us.

For {company}


Authorised signatory


I accept this offer.

Name and signature: ____________________     Date: ____________`;
const settingsSchema = new mongoose.Schema({
    _id: String,
    onboarding: { type: [String], default: DEFAULT_ONBOARDING },
    offerTemplate: { type: String, maxlength: 8000, default: DEFAULT_OFFER },
    departments: [String],
    designations: [String],
});
const HrSettings = mongoose.model('HrSettings', settingsSchema, 'hr_settings');
const onboardingItems = async () => (await HrSettings.findById('hr').lean())?.onboarding ?? DEFAULT_ONBOARDING;

const offerTemplate = async () => (await HrSettings.findById('hr').lean())?.offerTemplate || DEFAULT_OFFER;

const namedLists = async () => {
    const saved = await HrSettings.findById('hr').lean();
    return { departments: saved?.departments || [], designations: saved?.designations || [] };
};

module.exports = {
    namedLists,
    offerTemplate,
    HrSettings,
    onboardingItems,
    DOCUMENT_TYPES,
    EmployeeDocument: mongoose.model('EmployeeDocument', documentSchema, 'hr_documents'),
    Holiday: mongoose.model('Holiday', holidaySchema, 'hr_holidays'),
    LeaveType: mongoose.model('LeaveType', leaveTypeSchema, 'hr_leave_types'),
    LeaveAdjustment: mongoose.model('LeaveAdjustment', adjustmentSchema, 'hr_leave_adjustments'),
    LeaveRequest: mongoose.model('LeaveRequest', requestSchema, 'hr_leave_requests'),
    Attendance: mongoose.model('Attendance', attendanceSchema, 'hr_attendance'),
};
