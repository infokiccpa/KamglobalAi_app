const mongoose = require('mongoose');

const EMPLOYMENT_TYPES = ['full_time', 'contract', 'intern', 'part_time'];
const EMPLOYEE_STATUSES = ['active', 'notice', 'exited'];
// Encrypted before saving (see services/secrets.js) and shown masked.
const PRIVATE_FIELDS = ['bankName', 'bankAccount', 'bankCode', 'panNumber', 'civilId', 'passportNumber'];

const text = (maxlength = 120) => ({ type: String, trim: true, maxlength, default: '' });
const day = { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'Use a date'] };

const employeeSchema = new mongoose.Schema(
    {
        code: { type: String, required: true, unique: true },
        name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 120 },
        // The login account, when this person has one.
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: [true, 'Choose a branch'] },
        department: text(),
        designation: text(),
        type: { type: String, enum: EMPLOYMENT_TYPES, default: 'full_time' },
        status: { type: String, enum: EMPLOYEE_STATUSES, default: 'active' },
        joinedOn: day,
        exitedOn: day,
        // Set once the leaver's login has been switched off, so an admin can turn it on again if needed.
        loginClosed: { type: Boolean, default: false },
        // End of probation: HR is reminded before it.
        probationEnds: day,
        // What was decided at the end of probation.
        probationStatus: { type: String, enum: ['', 'confirmed', 'extended'], default: '' },
        probationNote: text(300),
        // Usual shift; a roster entry for a day overrides it.
        shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift', default: null },
        workEmail: text(),
        personalEmail: text(),
        phone: text(40),
        dob: day,
        address: text(500),
        emergencyName: text(),
        emergencyRelation: text(60),
        emergencyPhone: text(40),
        private: { type: mongoose.Schema.Types.Mixed, default: {} },
        // The job application this person was hired from.
        application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
        checklist: [{
            text: { type: String, required: true, trim: true, maxlength: 200 },
            done: { type: Boolean, default: false },
            doneOn: { type: String, default: '' },
            doneBy: { type: String, default: '' },
        }],
    },
    { timestamps: true, minimize: false }
);
// One employee record per login.
employeeSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } });

module.exports = mongoose.model('Employee', employeeSchema, 'hr_employees');
module.exports.EMPLOYMENT_TYPES = EMPLOYMENT_TYPES;
module.exports.EMPLOYEE_STATUSES = EMPLOYEE_STATUSES;
module.exports.PRIVATE_FIELDS = PRIVATE_FIELDS;
