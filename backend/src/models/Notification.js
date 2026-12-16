const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, maxlength: 200 },
    detail: { type: String, default: '', maxlength: 600 },
    // A page inside the admin panel.
    link: { type: String, default: '/admin', maxlength: 200 },
    readAt: Date,
}, { timestamps: true });
// Old notices clear themselves.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 });

module.exports = mongoose.model('Notification', notificationSchema, 'notifications');
