const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['super_admin', 'admin', 'hr', 'recruiter', 'department_manager', 'sales', 'marketing', 'viewer', 'employee', 'finance_manager', 'accountant'];

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please add a valid email'],
        },
        passwordHash: { type: String, required: true, select: false },
        // Built-in role or a custom CRM role key; checked by the user controller.
        role: { type: String, maxlength: 80, default: 'viewer' },
        active: { type: Boolean, default: true },
        reportsTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
        branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
        twoFactorEnabled: { type: Boolean, default: false },
        // Encrypted secret, recovery code hashes and failure count; never sent to anyone.
        twoFactor: { type: mongoose.Schema.Types.Mixed, select: false },
        lastLoginAt: Date,
        // Hash and expiry of a password reset link that has not been used yet.
        reset: { type: mongoose.Schema.Types.Mixed, select: false },
        passwordChangedAt: Date,
        // Profile picture as a small JPEG data URL. Kept out of user lists; only the person's own session carries it.
        photo: { type: String, select: false },
    },
    { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(password) {
    this.passwordHash = await bcrypt.hash(password, 12);
    this.passwordChangedAt = new Date();
};

userSchema.methods.checkPassword = function checkPassword(password) {
    return bcrypt.compare(password, this.passwordHash);
};

userSchema.set('toJSON', {
    transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.twoFactor;
        delete ret.reset;
        delete ret.__v;
        return ret;
    },
});

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
