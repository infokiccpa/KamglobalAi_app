const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
    {
        lead: { type: mongoose.Schema.Types.ObjectId, ref: 'CrmLead', required: true },
        type: { type: String, required: true },
        text: { type: String, trim: true, maxlength: 5000, default: '' },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: { type: String, default: '' },
    },
    { timestamps: true }
);
activitySchema.index({ lead: 1, createdAt: -1 });

module.exports = mongoose.model('CrmActivity', activitySchema, 'crm_activities');
