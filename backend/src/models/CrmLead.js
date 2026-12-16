const mongoose = require('mongoose');
const C = require('../config/crm');

const text = (max = 200) => ({ type: String, trim: true, maxlength: max, default: '' });
const money = { type: Number, min: 0, max: 1e12, default: 0 };

const leadSchema = new mongoose.Schema(
    {
        leadId: { type: String, required: true, unique: true },
        companyName: { type: String, required: [true, 'Company name is required'], trim: true, maxlength: 200 },
        companyKey: { type: String, index: true },
        phoneKey: { type: String, index: true },
        website: text(300),
        industry: text(),
        country: text(),
        region: text(),
        location: text(),
        opportunity: text(500),
        contactPerson: text(),
        designation: text(),
        email: { ...text(), lowercase: true },
        phone: text(60),
        linkedin: text(300),
        // Other people at the same company; the main contact stays in the fields above.
        contacts: [{ name: { type: String, required: true, trim: true, maxlength: 120 }, designation: text(), email: text(), phone: text(60) }],
        notes: text(5000),
        serialNo: text(40),
        source: { type: String, default: 'Others' },
        leadStatus: { type: String, enum: C.LEAD_STATUSES, default: 'Cold' },
        currentStatus: { type: String, default: 'No Response Yet' },
        stage: { type: String, default: 'New Lead', index: true },
        stageChangedAt: { type: Date, default: Date.now },
        lostReason: text(500),
        services: [{ type: String, trim: true, maxlength: 120 }],
        contractValue: money,
        currency: { type: String, default: 'USD' },
        durationMonths: { type: Number, min: 1, max: 600, default: 12 },
        acv: money,
        orderBook: money,
        owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
        nextAction: text(500),
        nextFollowupAt: { type: Date, default: null, index: true },
        followupReminded: Date,
        // Website enquiries (Contact documents) that belong to this lead.
        enquiries: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Contact' }], index: true },
        deletedAt: { type: Date, default: null, index: true },
    },
    { timestamps: true }
);

module.exports = mongoose.model('CrmLead', leadSchema, 'crm_leads');
