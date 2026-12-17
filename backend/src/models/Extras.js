// HR and sales records beyond the basics: assets, reviews, training, timesheets, exits and targets.
const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;
const employee = { type: ObjectId, ref: 'Employee', required: true, index: true };
const branch = { type: ObjectId, ref: 'Branch', required: [true, 'Choose a branch'] };
const day = { type: String, required: [true, 'Choose a date'], match: [/^\d{4}-\d{2}-\d{2}$/, 'Use a date'] };
const optionalDay = { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'Use a date'] };
const text = (maxlength = 200) => ({ type: String, trim: true, maxlength, default: '' });
const need = (message, maxlength = 200) => ({ type: String, trim: true, maxlength, required: [true, message] });
const rating = { type: Number, min: 0, max: 5, default: 0 };

const model = (name, shape, collection) => mongoose.model(name, new mongoose.Schema(shape, { timestamps: true }), collection);

module.exports = {
    Asset: model('Asset', {
        branch, tag: need('Give it a tag or number', 40), name: need('Say what it is'), kind: text(60), serial: text(80), note: text(500),
        status: { type: String, enum: ['available', 'assigned', 'retired'], default: 'available' },
        holder: { type: ObjectId, ref: 'Employee', default: null },
        history: [{ _id: false, name: String, issued: String, returned: String }],
    }, 'hr_assets'),
    Review: model('Review', {
        employee, cycle: need('Name the review period', 60),
        goals: [{ _id: false, text: need('Describe each goal', 500), weight: { type: Number, min: 0, max: 100, default: 0 }, selfRating: rating, rating }],
        selfComment: text(2000), managerComment: text(2000),
        status: { type: String, enum: ['open', 'self_done', 'closed'], default: 'open' },
    }, 'hr_reviews'),
    Training: model('Training', {
        title: need('Name the training'), date: day, hours: { type: Number, min: 0, max: 1000, default: 0 }, trainer: text(120),
        attendees: [{ _id: false, employee: { type: ObjectId, ref: 'Employee', required: true }, attended: { type: Boolean, default: false }, certificate: text(120) }],
    }, 'hr_training'),
    Timesheet: model('Timesheet', {
        employee, date: day, project: need('Name the project', 120), hours: { type: Number, required: true, min: 0.25, max: 24 }, note: text(500),
        billable: { type: Boolean, default: true },
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        // The draft invoice it was billed on.
        invoice: { type: ObjectId, ref: 'FinDocument', default: null },
    }, 'hr_timesheets'),
    Exit: model('Exit', {
        employee, resignedOn: day, lastDay: day, reason: text(500),
        clearance: [{ text: need('Describe the step'), done: { type: Boolean, default: false } }],
        // Amounts in the smallest unit of the branch currency.
        settlement: [{ _id: false, name: need('Name each line', 80), amount: { type: Number, required: true } }],
        currency: String,
        // The day the settlement was paid out; empty while it is still owed.
        paidOn: { type: String, default: '' },
        status: { type: String, enum: ['open', 'closed'], default: 'open' },
    }, 'hr_exits'),
    Target: model('Target', {
        user: { type: ObjectId, ref: 'User', required: true },
        month: { type: String, required: true, match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose the month'] },
        currency: need('Choose a currency', 3), amount: { type: Number, required: true, min: 0 },
    }, 'crm_targets'),
};
