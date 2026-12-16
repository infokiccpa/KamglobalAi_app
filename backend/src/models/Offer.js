const mongoose = require('mongoose');

// One offer made to a candidate. Kept apart from the application so that salary never travels with it.
// A withdrawn or declined offer stays as history; a new one can then be made.
const OFFER_STATUSES = ['pending', 'approved', 'sent', 'accepted', 'declined', 'withdrawn'];

const offerSchema = new mongoose.Schema(
    {
        application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
        branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
        branchName: String,
        timezone: String,
        designation: { type: String, required: true, trim: true, maxlength: 120 },
        salary: { type: Number, required: true, min: 0 },
        currency: { type: String, required: true },
        joiningDate: { type: String, required: true },
        // The last day, in the branch's time zone, on which the candidate can answer.
        validUntil: { type: String, required: true },
        letter: { type: String, required: true, maxlength: 10000 },
        status: { type: String, enum: OFFER_STATUSES, default: 'pending' },
        // Only the hash is kept; the link itself is shown once, when it is sent.
        tokenHash: { type: String, select: false, index: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdByName: String,
        approvedByName: String,
        approvedAt: Date,
        sentAt: Date,
        respondedAt: Date,
        responseName: String,
        responseNote: String,
        responseIp: String,
    },
    { timestamps: true }
);

module.exports = mongoose.model('Offer', offerSchema, 'offers');
