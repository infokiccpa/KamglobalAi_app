const mongoose = require('mongoose');

// Permissions per role and module. Built-in roles appear here only once their defaults have been changed.
const roleSchema = new mongoose.Schema(
    {
        key: { type: String, required: true, unique: true },
        name: { type: String, required: true, trim: true, maxlength: 50 },
        custom: { type: Boolean, default: false },
        // { crm: { actions: ['view'], scope: 'own' }, audit: { actions: [] } }
        grants: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    { timestamps: true, minimize: false }
);

module.exports = mongoose.model('Role', roleSchema, 'roles');
