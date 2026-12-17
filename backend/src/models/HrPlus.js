// Shifts, rosters and overtime. Later HR features (letters, helpdesk, policies...) are added here too.
const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;
const employee = { type: ObjectId, ref: 'Employee', required: true, index: true };
const time = { type: String, required: [true, 'Enter a time as HH:MM'], match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a time as HH:MM'] };
const day = { type: String, required: [true, 'Choose a date'], match: [/^\d{4}-\d{2}-\d{2}$/, 'Use a date'] };
const model = (name, shape, collection, setup) => {
    const schema = new mongoose.Schema(shape, { timestamps: true });
    if (setup) setup(schema);
    return mongoose.model(name, schema, collection);
};

module.exports = {
    Shift: model('Shift', {
        name: { type: String, required: [true, 'Name the shift'], trim: true, maxlength: 60 },
        branch: { type: ObjectId, ref: 'Branch', required: [true, 'Choose a branch'] },
        start: time,
        end: time,
        // Minutes after the start that still count as on time.
        grace: { type: Number, min: 0, max: 240, default: 15 },
        // Arriving later than this many minutes after the start counts as a half day. 0 = never.
        halfDayAfter: { type: Number, min: 0, max: 600, default: 0 },
        active: { type: Boolean, default: true },
    }, 'hr_shifts'),
    // One row per person per day they differ from their usual shift: a shift of the day, or a day off.
    Roster: model('Roster', {
        employee, date: day, shift: { type: ObjectId, ref: 'Shift', default: null },
    }, 'hr_roster', (s) => s.index({ employee: 1, date: 1 }, { unique: true })),
    Overtime: model('Overtime', {
        employee, date: day,
        hours: { type: Number, required: [true, 'Enter the hours'], min: 0.25, max: 16 },
        reason: { type: String, trim: true, maxlength: 300, default: '' },
        // Paid with salary, or taken later as a day off.
        payout: { type: String, enum: ['pay', 'compoff'], default: 'pay' },
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
        decidedBy: { type: ObjectId, ref: 'User' },
        decisionNote: { type: String, trim: true, maxlength: 300, default: '' },
        compOffDays: { type: Number, default: 0 },
    }, 'hr_overtime'),
    // A certificate or letter asked for by an employee (or started by HR), prepared and issued by HR.
    Letter: model('Letter', {
        employee,
        type: { type: String, enum: ['salary_certificate', 'experience', 'relieving', 'address_proof', 'employment'], required: true },
        purpose: { type: String, trim: true, maxlength: 200, default: '' },
        status: { type: String, enum: ['requested', 'issued', 'declined'], default: 'requested', index: true },
        // The final wording, kept as issued.
        body: { type: String, maxlength: 8000, default: '' },
        reference: { type: String, default: '' },
        issuedBy: { type: ObjectId, ref: 'User' },
        issuedOn: { type: String, default: '' },
        note: { type: String, trim: true, maxlength: 300, default: '' },
    }, 'hr_letters'),
    // A company policy staff must read. Changing the wording with "ask again" raises the version.
    Policy: model('Policy', {
        title: { type: String, required: [true, 'Give the policy a title'], trim: true, maxlength: 120 },
        body: { type: String, required: [true, 'Write the policy'], trim: true, maxlength: 30000 },
        version: { type: Number, default: 1 },
        // Empty = everyone; otherwise only employees of this branch.
        branch: { type: ObjectId, ref: 'Branch', default: null },
        active: { type: Boolean, default: true },
    }, 'hr_policies'),
    PolicyAck: model('PolicyAck', {
        policy: { type: ObjectId, ref: 'Policy', required: true, index: true }, employee, version: { type: Number, required: true }, on: { type: Date, default: Date.now },
    }, 'hr_policy_acks', (s) => s.index({ policy: 1, employee: 1, version: 1 }, { unique: true })),
    // A verbal or written warning, suspension or similar record on an employee's file.
    Warning: model('Warning', {
        employee, date: day,
        kind: { type: String, enum: ['verbal', 'written', 'final', 'suspension', 'other'], default: 'written' },
        subject: { type: String, required: [true, 'Say what it is about'], trim: true, maxlength: 160 },
        details: { type: String, trim: true, maxlength: 3000, default: '' },
        issuedBy: { type: ObjectId, ref: 'User' },
        // The employee has seen it.
        seenOn: { type: String, default: '' },
        employeeReply: { type: String, trim: true, maxlength: 1000, default: '' },
    }, 'hr_warnings'),
    // A question, request or complaint from an employee to HR, with the replies on it.
    Ticket: model('Ticket', {
        employee,
        category: { type: String, enum: ['payroll', 'leave', 'policy', 'it', 'grievance', 'other'], default: 'other' },
        subject: { type: String, required: [true, 'Say what it is about'], trim: true, maxlength: 160 },
        // Confidential cases (complaints about a person) are seen only by HR with access to sensitive records.
        confidential: { type: Boolean, default: false },
        status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open', index: true },
        thread: [{ _id: false, name: String, staff: Boolean, text: { type: String, maxlength: 2000 }, at: { type: Date, default: Date.now } }],
    }, 'hr_tickets'),
    // India: investments and expenses an employee declares for the financial year, with proof, checked by HR.
    TaxDeclaration: model('TaxDeclaration', {
        employee,
        // The year the financial year starts in (2026 = April 2026 to March 2027).
        year: { type: Number, required: true },
        items: [{
            section: { type: String, required: [true, 'Choose a section'], trim: true, maxlength: 40 },
            description: { type: String, trim: true, maxlength: 200, default: '' },
            amount: { type: Number, required: [true, 'Enter each amount'], min: 0 },
            verifiedAmount: { type: Number, min: 0, default: 0 },
            proofName: { type: String, default: '' },
            proofStored: { type: String, default: '' },
        }],
        status: { type: String, enum: ['draft', 'submitted', 'verified', 'rejected'], default: 'draft', index: true },
        note: { type: String, trim: true, maxlength: 300, default: '' },
        verifiedBy: { type: ObjectId, ref: 'User' },
    }, 'hr_tax_declarations', (s) => s.index({ employee: 1, year: 1 }, { unique: true })),
    // A skill HR tracks across the company, and each person's level in it (rated by themselves and by a manager).
    Skill: model('Skill', {
        name: { type: String, required: [true, 'Name the skill'], trim: true, maxlength: 60, unique: true },
        category: { type: String, trim: true, maxlength: 60, default: '' },
    }, 'hr_skills'),
    EmployeeSkill: model('EmployeeSkill', {
        employee, skill: { type: ObjectId, ref: 'Skill', required: true },
        level: { type: Number, min: 0, max: 5, default: 0 },
        selfLevel: { type: Number, min: 0, max: 5, default: 0 },
        ratedBy: { type: ObjectId, ref: 'User' },
    }, 'hr_employee_skills', (s) => s.index({ employee: 1, skill: 1 }, { unique: true })),
    // Feedback about one person from the people around them. Answers are shown only as group averages.
    Feedback: model('Feedback', {
        employee, title: { type: String, required: [true, 'Name the round'], trim: true, maxlength: 80 },
        status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
        raters: [{ _id: false, employee: { type: ObjectId, ref: 'Employee', required: true }, relation: { type: String, enum: ['manager', 'peer', 'report', 'self'], default: 'peer' }, done: { type: Boolean, default: false } }],
        // No rater id is kept with an answer, so a result cannot be traced to one person.
        answers: [{ _id: false, relation: String, ratings: [Number], strengths: { type: String, maxlength: 1000 }, improve: { type: String, maxlength: 1000 } }],
        createdBy: { type: ObjectId, ref: 'User' },
    }, 'hr_feedback'),
    // The people a branch plans to have in a department, to compare with who is there.
    Headcount: model('Headcount', {
        branch: { type: ObjectId, ref: 'Branch', required: [true, 'Choose a branch'] },
        department: { type: String, required: [true, 'Name the department'], trim: true, maxlength: 80 },
        budgeted: { type: Number, required: [true, 'Enter the planned number'], min: 0, max: 10000 },
    }, 'hr_headcount', (s) => s.index({ branch: 1, department: 1 }, { unique: true })),
};
