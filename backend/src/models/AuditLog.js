const mongoose = require('mongoose');

// Who changed what. Entries are only ever added.
const auditSchema = new mongoose.Schema(
    {
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: String,
        action: { type: String, required: true },
        entity: { type: String, required: true },
        entityId: String,
        label: String,
        changes: [{ _id: false, field: String, from: String, to: String }],
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);
auditSchema.index({ createdAt: -1 });
auditSchema.index({ entity: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditSchema, 'audit_logs');
