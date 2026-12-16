const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;
const day = { type: String, required: [true, 'Choose the dates'], match: [/^\d{4}-\d{2}-\d{2}$/, 'Use a date'] };

const contractSchema = new mongoose.Schema({
    lead: { type: ObjectId, ref: 'CrmLead', required: true, index: true },
    title: { type: String, required: [true, 'Give the contract a name'], trim: true, maxlength: 200 },
    startDate: day,
    endDate: day,
    value: { type: Number, min: 0, max: 1e12, default: 0 },
    currency: { type: String, default: 'USD' },
    // The owner is reminded this many days before the end.
    noticeDays: { type: Number, min: 0, max: 365, default: 30 },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
    remindedFor: { type: String, default: '' },
    createdBy: { type: ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('CrmContract', contractSchema, 'crm_contracts');
