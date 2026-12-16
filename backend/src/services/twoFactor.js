// Two-step sign-in: the app secret (encrypted), one-time recovery codes and a lock after wrong codes.
const crypto = require('crypto');
const User = require('../models/User');
const secrets = require('./secrets');
const totp = require('./totp');

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

const hash = (code) => crypto.createHash('sha256').update(code).digest('hex');
const clean = (code) => String(code || '').replace(/[\s-]/g, '').toLowerCase();
const newRecoveryCodes = () => Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex'));

// Returns null when the code is accepted, otherwise the message to show.
const check = async (userId, input) => {
    const state = (await User.findById(userId).select('+twoFactor').lean())?.twoFactor || {};
    if (state.lockedUntil && state.lockedUntil > new Date()) return 'Too many wrong codes. Try again in 15 minutes.';
    const code = clean(input);
    const reset = { 'twoFactor.failures': 0, 'twoFactor.lockedUntil': null };

    const secret = secrets.decrypt(state.secret);
    const step = secret ? totp.match(secret, code) : null;
    if (step !== null) {
        // Matching on the last used step means a code cannot be used twice.
        const used = await User.updateOne(
            { _id: userId, $or: [{ 'twoFactor.lastStep': { $lt: step } }, { 'twoFactor.lastStep': null }] },
            { ...reset, 'twoFactor.lastStep': step }
        );
        if (used.modifiedCount) return null;
    } else if (/^[0-9a-f]{10}$/.test(code)) {
        const spent = await User.updateOne({ _id: userId, 'twoFactor.recovery': hash(code) }, { ...reset, $pull: { 'twoFactor.recovery': hash(code) } });
        if (spent.modifiedCount) return null;
    }

    const after = await User.findByIdAndUpdate(userId, { $inc: { 'twoFactor.failures': 1 } }, { new: true }).select('+twoFactor');
    if (after.twoFactor.failures >= MAX_FAILURES) {
        await User.updateOne({ _id: userId }, { 'twoFactor.failures': 0, 'twoFactor.lockedUntil': new Date(Date.now() + LOCK_MINUTES * 60000) });
    }
    return 'That code is not right';
};

const begin = async (userId) => {
    const secret = totp.newSecret();
    await User.updateOne({ _id: userId }, { 'twoFactor.pending': secrets.encrypt(secret) });
    return secret;
};

// Turns it on once the person proves their app shows the right code.
const enable = async (userId, input) => {
    const state = (await User.findById(userId).select('+twoFactor').lean())?.twoFactor || {};
    const secret = secrets.decrypt(state.pending);
    const step = secret ? totp.match(secret, clean(input)) : null;
    if (step === null) return null;
    const recovery = newRecoveryCodes();
    await User.updateOne({ _id: userId }, {
        twoFactorEnabled: true,
        // Sessions opened with the password alone stop working.
        passwordChangedAt: new Date(),
        twoFactor: { secret: state.pending, lastStep: step, recovery: recovery.map(hash), failures: 0 },
    });
    return recovery;
};

const disable = (userId) => User.updateOne({ _id: userId }, { twoFactorEnabled: false, $unset: { twoFactor: 1 } });

module.exports = { check, begin, enable, disable };
