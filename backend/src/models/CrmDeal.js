const mongoose = require('mongoose');
const C = require('../config/crm');

const dealSchema = new mongoose.Schema(
    {
        dealId: { type: String, required: true, unique: true },
        lead: { type: mongoose.Schema.Types.ObjectId, ref: 'CrmLead', required: true, index: true },
        companyName: { type: String, required: true },
        service: { type: String, trim: true, maxlength: 120, default: '' },
        contractValue: { type: Number, min: 0, max: 1e12, default: 0 },
        currency: { type: String, default: 'USD' },
        durationMonths: { type: Number, min: 1, max: 600, default: 12 },
        billingModel: { type: String, enum: C.BILLING_MODELS, default: 'recurring' },
        status: { type: String, enum: C.DEAL_STATUSES, default: 'active' },
        acv: { type: Number, default: 0 },
        startDate: Date,
        owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        notes: { type: String, trim: true, maxlength: 5000, default: '' },
    },
    { timestamps: true }
);

module.exports = mongoose.model('CrmDeal', dealSchema, 'crm_deals');
