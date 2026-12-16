const AuditLog = require('../models/AuditLog');

const show = (value) => {
    if (value === undefined || value === null || value === '') return '';
    if (value instanceof Date) return value.toISOString();
    return (Array.isArray(value) ? value.join(', ') : String(value)).slice(0, 500);
};

// The listed fields that differ between two plain snapshots of a record.
const diff = (before, after, fields) => fields
    .map((field) => ({ field, from: show(before[field]), to: show(after[field]) }))
    .filter((c) => c.from !== c.to);

// A failed audit write is reported but does not undo the change the person already made.
const audit = async (req, action, entity, record, changes = []) => {
    try {
        await AuditLog.create({
            by: req.user._id,
            byName: req.user.name,
            action,
            entity,
            entityId: record?.id ? String(record.id) : '',
            label: record?.label || '',
            changes,
        });
    } catch (err) {
        console.error('Audit log write failed:', err.message);
    }
};

module.exports = { audit, diff };
