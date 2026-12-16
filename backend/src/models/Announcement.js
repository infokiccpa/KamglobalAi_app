const mongoose = require('mongoose');

// A notice for everyone, or for one branch.
const schema = new mongoose.Schema({
    title: { type: String, required: [true, 'Give it a title'], trim: true, maxlength: 150 },
    body: { type: String, trim: true, maxlength: 3000, default: '' },
    branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    // Last day it is shown; empty keeps it up.
    until: { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'Use a date'] },
    byName: String,
}, { timestamps: true });

module.exports = mongoose.model('Announcement', schema, 'announcements');
