const mongoose = require('mongoose');

// A legal entity / office. HRM and Finance records belong to one.
const branchSchema = new mongoose.Schema(
    {
        code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 6 },
        name: { type: String, required: [true, 'Branch name is required'], trim: true, maxlength: 120 },
        country: { type: String, required: true, uppercase: true, trim: true, maxlength: 2 },
        currency: { type: String, required: true, uppercase: true, trim: true, maxlength: 3 },
        timezone: { type: String, required: true, trim: true, maxlength: 60 },
        weekend: [{ type: Number, min: 0, max: 6 }], // 0 = Sunday
        shiftStart: { type: String, default: '09:30', match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM'] },
        active: { type: Boolean, default: true },
        // Check-in limits. Empty = from anywhere.
        officeIps: [{ type: String, trim: true, maxlength: 45 }],
        officeLocation: {
            lat: { type: Number, min: -90, max: 90 },
            lng: { type: Number, min: -180, max: 180 },
            radius: { type: Number, min: 0, max: 100000 },
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Branch', branchSchema, 'branches');
