const mongoose = require('mongoose');

// Every email the system sends, or could not send. The text is kept only for mail a person wrote.
const logSchema = new mongoose.Schema(
    {
        to: { type: String, required: true },
        subject: { type: String, default: '', maxlength: 300 },
        body: { type: String, default: '', maxlength: 10000 },
        attachment: { type: String, default: '', maxlength: 200 },
        status: { type: String, enum: ['sent', 'failed', 'skipped'], required: true },
        error: { type: String, default: '', maxlength: 300 },
        auto: { type: Boolean, default: true },
        byName: { type: String, default: '' },
        refType: { type: String, default: '' },
        refId: { type: mongoose.Schema.Types.ObjectId },
    },
    { timestamps: true }
);
logSchema.index({ refType: 1, refId: 1, createdAt: -1 });
logSchema.index({ createdAt: -1 });

const settingsSchema = new mongoose.Schema({ key: { type: String, unique: true }, autos: { type: Map, of: Boolean, default: {} } });

module.exports = {
    EmailLog: mongoose.model('EmailLog', logSchema, 'email_log'),
    MailSettings: mongoose.model('MailSettings', settingsSchema, 'mail_settings'),
};
