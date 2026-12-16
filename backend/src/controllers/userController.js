const mongoose = require('mongoose');
const User = require('../models/User');
const Branch = require('../models/Branch');
const { isRole, teamIds } = require('../services/access');
const { audit, diff } = require('../services/audit');
const twoFactor = require('../services/twoFactor');
const notify = require('../services/notify');
const { validPassword, PASSWORD_RULE } = require('./authController');

const activeSuperAdmins = (excludeId) =>
    User.countDocuments({ role: 'super_admin', active: true, _id: { $ne: excludeId } });

const AUDITED = ['name', 'email', 'role', 'active', 'reportsTo', 'branch'];
const record = (user) => ({ id: user._id, label: `${user.name} <${user.email}>` });

// Sets "reports to" and branch from the request. Returns an error message when they are not acceptable.
const applyPlacement = async (user, body) => {
    if (body.reportsTo !== undefined) {
        const boss = body.reportsTo || null;
        if (boss) {
            if (!mongoose.isValidObjectId(boss) || !(await User.exists({ _id: boss }))) return 'Choose a valid manager';
            // Someone's own report (at any depth) cannot also be their manager.
            if ((await teamIds(user._id)).includes(String(boss))) return 'This would make the reporting line go in a circle';
        }
        user.reportsTo = boss;
    }
    if (body.branch !== undefined) {
        const branch = body.branch || null;
        if (branch && !(mongoose.isValidObjectId(branch) && (await Branch.exists({ _id: branch })))) return 'Choose a valid branch';
        user.branch = branch;
    }
    return null;
};

// @route   GET /api/admin/users
const listUsers = async (_req, res) => {
    const users = await User.find().sort({ createdAt: 1 });
    res.json({ success: true, data: users });
};

// @route   POST /api/admin/users
const createUser = async (req, res) => {
    const { name, email, role, password } = req.body || {};
    if (!(await isRole(role))) return res.status(400).json({ success: false, error: 'Choose a valid role' });
    if (!validPassword(password)) return res.status(400).json({ success: false, error: PASSWORD_RULE });
    const exists = await User.exists({ email: String(email || '').toLowerCase().trim() });
    if (exists) return res.status(409).json({ success: false, error: 'A user with this email already exists' });

    const user = new User({ name, email, role });
    const problem = await applyPlacement(user, req.body);
    if (problem) return res.status(400).json({ success: false, error: problem });
    await user.setPassword(password);
    await user.save();
    await audit(req, 'create', 'user', record(user), diff({}, user.toObject(), AUDITED));
    // The password is never emailed.
    notify.toAddress(user.email, 'Your KAM Global admin account is ready', ['Sign in with this email address. Your administrator gives you the first password; change it under My profile.'], '/admin');
    res.status(201).json({ success: true, data: user });
};

// @route   PATCH /api/admin/users/:id
const updateUser = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, error: 'User not found' });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const { name, role, active, password } = req.body || {};
    const isSelf = user._id.equals(req.user._id);
    const losesSuperAdmin = user.role === 'super_admin' && ((role && role !== 'super_admin') || active === false);

    if (isSelf && (role || active === false)) {
        return res.status(400).json({ success: false, error: 'You cannot change your own role or deactivate yourself' });
    }
    if (losesSuperAdmin && (await activeSuperAdmins(user._id)) === 0) {
        return res.status(400).json({ success: false, error: 'At least one active Super Admin is required' });
    }

    const before = user.toObject();
    if (name !== undefined) user.name = name;
    if (role !== undefined) {
        if (!(await isRole(role))) return res.status(400).json({ success: false, error: 'Choose a valid role' });
        user.role = role;
    }
    if (active !== undefined) user.active = Boolean(active);
    const problem = await applyPlacement(user, req.body || {});
    if (problem) return res.status(400).json({ success: false, error: problem });
    if (password) {
        if (!validPassword(password)) return res.status(400).json({ success: false, error: PASSWORD_RULE });
        await user.setPassword(password);
    }
    await user.save();
    const changes = diff(before, user.toObject(), AUDITED);
    // For someone who lost their phone. Nobody can clear their own this way.
    if (req.body?.resetTwoFactor && !user._id.equals(req.user._id) && user.twoFactorEnabled) {
        await twoFactor.disable(user._id);
        user.twoFactorEnabled = false;
        changes.push({ field: 'two-step sign-in', from: 'on', to: 'off' });
    }
    if (password) changes.push({ field: 'password', from: '', to: 'reset' });
    if (changes.length) await audit(req, 'update', 'user', record(user), changes);
    res.json({ success: true, data: user });
};

// @route   DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, error: 'User not found' });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (user._id.equals(req.user._id)) {
        return res.status(400).json({ success: false, error: 'You cannot delete your own account' });
    }
    if (user.role === 'super_admin' && (await activeSuperAdmins(user._id)) === 0) {
        return res.status(400).json({ success: false, error: 'At least one active Super Admin is required' });
    }
    await user.deleteOne();
    await User.updateMany({ reportsTo: user._id }, { reportsTo: null });
    await audit(req, 'delete', 'user', record(user));
    res.json({ success: true });
};

module.exports = { listUsers, createUser, updateUser, deleteUser };
