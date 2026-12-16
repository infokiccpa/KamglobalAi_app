const mongoose = require('mongoose');

// A manager's request to hire. Approving it opens a draft job, so nothing is typed twice.
const requisitionSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 120 },
        department: { type: String, trim: true, maxlength: 60 },
        location: { type: String, required: true, trim: true, maxlength: 120 },
        vacancies: { type: Number, min: 1, max: 100, default: 1 },
        experience: { type: String, trim: true, maxlength: 120 },
        reason: { type: String, required: true, trim: true, maxlength: 2000 },
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        byName: String,
        decidedByName: String,
        decidedAt: Date,
        decisionNote: { type: String, trim: true, maxlength: 1000 },
        job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Requisition', requisitionSchema, 'requisitions');
