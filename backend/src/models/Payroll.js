const mongoose = require('mongoose');

// Money is kept in the smallest unit of the branch currency. Rule amounts are typed as ordinary numbers.
const { ObjectId, Mixed } = mongoose.Schema.Types;
const user = { type: ObjectId, ref: 'User' };

const structureSchema = new mongoose.Schema({
    employee: { type: ObjectId, ref: 'Employee', required: true, unique: true },
    currency: { type: String, required: true },
    // The first earning is treated as basic pay.
    components: [{ _id: false, name: { type: String, required: true, trim: true, maxlength: 80 }, type: { type: String, enum: ['earning', 'deduction'], required: true }, amount: { type: Number, min: 0, required: true } }],
    // Every version of the salary and the month it starts from; `components` is the latest one.
    revisions: [{ _id: false, from: String, components: [Mixed] }],
}, { timestamps: true });

// Money lent or advanced to an employee, taken back from pay a part at a time.
const loanSchema = new mongoose.Schema({
    employee: { type: ObjectId, ref: 'Employee', required: true, index: true },
    branch: { type: ObjectId, ref: 'Branch', required: true },
    date: { type: String, required: true },
    currency: { type: String, required: true },
    amount: { type: Number, required: true },
    instalment: { type: Number, required: true },
    startMonth: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    note: { type: String, trim: true, maxlength: 300, default: '' },
    // Paid back by hand, outside payroll.
    repaid: [{ _id: false, date: String, amount: Number }],
    // Cleared against a leaving employee's final settlement, so no cash moves.
    settled: [{ _id: false, date: String, amount: Number }],
}, { timestamps: true });

// A statutory or company rule. Nothing is filled in: the rates come from the CA or consultant.
const ruleSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 80 },
    payer: { type: String, enum: ['employee', 'employer'], default: 'employee' },
    base: { type: String, enum: ['basic', 'gross'], default: 'basic' },
    percent: { type: Number, min: 0, max: 100, default: 0 },
    fixed: { type: Number, min: 0, default: 0 },
    // Percentage is worked on no more than this much. 0 = no ceiling.
    ceiling: { type: Number, min: 0, default: 0 },
    // Applies only when gross pay is within these. 0 = no limit.
    grossFrom: { type: Number, min: 0, default: 0 },
    grossUpTo: { type: Number, min: 0, default: 0 },
}, { _id: false });

const paySettingsSchema = new mongoose.Schema({
    branch: { type: ObjectId, ref: 'Branch', required: true, unique: true },
    // What a month is divided by when pay is cut for days not paid.
    divisor: { type: String, enum: ['calendar', 'working', '26', '30'], default: 'calendar' },
    deductAbsent: { type: Boolean, default: false },
    // Approved overtime paid with salary: hourly rate = basic / days in month / hours per day, times the multiplier. 0 = not paid.
    overtime: { multiplier: { type: Number, min: 0, max: 10, default: 0 }, hoursPerDay: { type: Number, min: 1, max: 24, default: 8 } },
    rules: [ruleSchema],
    // Yearly income tax worked into each month. No slabs = no tax is taken.
    incomeTax: {
        slabs: [{ _id: false, upTo: { type: Number, min: 0, default: 0 }, percent: { type: Number, min: 0, max: 100, default: 0 } }],
        standardDeduction: { type: Number, min: 0, default: 0 },
        // No tax at all when yearly taxable pay is at or below this.
        rebateUpTo: { type: Number, min: 0, default: 0 },
        cessPercent: { type: Number, min: 0, max: 100, default: 0 },
        // The month the tax year starts in (4 = April). 0 = April for INR, January otherwise. Used for yearly statements and declarations.
        fyStartMonth: { type: Number, min: 0, max: 12, default: 0 },
        // Take verified tax declarations off the yearly pay before working out tax. Only switch this on when the slabs match the regime your CA uses.
        useDeclarations: { type: Boolean, default: false },
    },
    // End-of-service pay: days of basic per year of service, in two tiers.
    gratuity: {
        daysFirst: { type: Number, min: 0, max: 366, default: 0 },
        tierYears: { type: Number, min: 0, max: 60, default: 5 },
        daysAfter: { type: Number, min: 0, max: 366, default: 0 },
        monthDays: { type: Number, min: 1, max: 31, default: 26 },
        minYears: { type: Number, min: 0, max: 60, default: 0 },
    },
}, { timestamps: true });

const runSchema = new mongoose.Schema({
    branch: { type: ObjectId, ref: 'Branch', required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    currency: { type: String, required: true },
    status: { type: String, enum: ['draft', 'approved', 'paid'], default: 'draft' },
    items: [Mixed],
    createdBy: user,
    approvedBy: user,
    paidOn: { type: String, default: '' },
}, { timestamps: true });
runSchema.index({ branch: 1, month: 1 }, { unique: true });

module.exports = {
    SalaryStructure: mongoose.model('SalaryStructure', structureSchema, 'pay_structures'),
    PaySettings: mongoose.model('PaySettings', paySettingsSchema, 'pay_settings'),
    PayRun: mongoose.model('PayRun', runSchema, 'pay_runs'),
    Loan: mongoose.model('Loan', loanSchema, 'pay_loans'),
};
