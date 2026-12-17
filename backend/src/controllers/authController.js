const crypto = require('crypto');
const User = require('../models/User');
const { mailReady, sendToCustomer } = require('../utils/mailer');
const { escapeHtml } = require('../utils/http');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { signToken } = require('../middleware/auth');
const { sessionUser, mustEnableTwoFactor } = require('../services/access');
const twoFactor = require('../services/twoFactor');
const secrets = require('../services/secrets');
const { audit } = require('../services/audit');

const MIN_PASSWORD = 10;

const validPassword = (password) =>
    typeof password === 'string' && password.length >= MIN_PASSWORD && /[A-Za-z]/.test(password) && /\d/.test(password);

const PASSWORD_RULE = `Password must be at least ${MIN_PASSWORD} characters and include letters and numbers`;

// @route   POST /api/auth/login
const login = async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
        return res.status(400).json({ success: false, error: 'Email and password are required' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+passwordHash');
    const ok = user && user.active && (await user.checkPassword(String(password)));
    if (!ok) {
        return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }
    if (user.twoFactorEnabled) {
        const { code } = req.body;
        // The password was right: ask for the second step.
        if (!code) return res.json({ success: true, twoFactor: true });
        const problem = await twoFactor.check(user._id, code);
        if (problem) return res.status(401).json({ success: false, error: problem });
    }
    user.lastLoginAt = new Date();
    await user.save();
    res.json({ success: true, token: signToken(user), user: await sessionUser(user) });
};

// @route   GET /api/auth/me
const me = async (req, res) => res.json({ success: true, user: await sessionUser(req.user) });

// The signed-in person's own details. Nothing here belongs to anyone else.
const EMPLOYEE_FIELDS = 'code designation department type status joinedOn workEmail personalEmail phone dob address emergencyName emergencyRelation emergencyPhone';

// The browser crops and shrinks the picture before sending it, so only a small JPEG is accepted.
const MAX_PHOTO = 150000;
const isJpeg = (value) => typeof value === 'string' && value.length <= MAX_PHOTO
    && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value);

// @route   PUT /api/auth/photo   { photo }
const setPhoto = async (req, res) => {
    if (!isJpeg(req.body?.photo)) return res.status(400).json({ success: false, error: 'Choose a JPG, PNG or WebP picture' });
    await User.updateOne({ _id: req.user._id }, { photo: req.body.photo });
    return res.json({ success: true });
};

// @route   DELETE /api/auth/photo
const removePhoto = async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $unset: { photo: 1 } });
    res.json({ success: true });
};

// @route   GET /api/auth/profile
const profile = async (req, res) => {
    const { user } = req;
    // Personal records wait until a required second sign-in step is on.
    const locked = await mustEnableTwoFactor(user);
    const [branch, manager, employee] = await Promise.all([
        user.branch ? Branch.findById(user.branch).select('name').lean() : null,
        user.reportsTo ? User.findById(user.reportsTo).select('name').lean() : null,
        locked ? null : Employee.findOne({ user: user._id }).select(EMPLOYEE_FIELDS).lean(),
    ]);
    res.json({
        success: true,
        data: {
            account: {
                branch: branch?.name || '', reportsTo: manager?.name || '',
                createdAt: user.createdAt, lastLoginAt: user.lastLoginAt || null, passwordChangedAt: user.passwordChangedAt || null,
            },
            employee,
        },
    });
};

const RESET_MINUTES = 30;
const hashOf = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// @route   POST /api/auth/forgot   { email }
// The answer is the same whether or not the address has an account.
const forgotPassword = async (req, res) => {
    if (!mailReady()) return res.status(503).json({ success: false, error: 'Email is not set up. Ask your Super Admin to reset the password.' });
    const user = await User.findOne({ email: String(req.body?.email || '').toLowerCase().trim(), active: true });
    if (user) {
        const token = crypto.randomBytes(32).toString('hex');
        await User.updateOne({ _id: user._id }, { reset: { hash: hashOf(token), expires: Date.now() + RESET_MINUTES * 60000 } });
        const link = `${process.env.SITE_URL || 'https://kamglobalai.com'}/login?reset=${token}`;
        // Not awaited, so the reply takes the same time for an unknown address.
        sendToCustomer(user.email, 'Set a new password', `<p>Hello ${escapeHtml(user.name)},</p><p><a href="${escapeHtml(link)}">Set a new password</a>. The link works once, for ${RESET_MINUTES} minutes.</p><p>If you did not ask for this, ignore this email.</p>`)
            .catch((err) => console.error(`Reset email failed: ${err.message}`));
    }
    return res.json({ success: true, message: 'If that address has an account, a link has been sent to it.' });
};

// @route   POST /api/auth/reset   { token, password }
const resetPassword = async (req, res) => {
    const { token, password } = req.body || {};
    if (!validPassword(password)) return res.status(400).json({ success: false, error: PASSWORD_RULE });
    // Taken off the account in the same step, so a link cannot be used twice.
    const user = await User.findOneAndUpdate({ 'reset.hash': hashOf(token), 'reset.expires': { $gt: Date.now() }, active: true }, { $unset: { reset: 1 } });
    if (!user) return res.status(400).json({ success: false, error: 'This link has been used or has run out. Ask for a new one.' });
    await user.setPassword(password);
    await user.save();
    req.user = user;
    await audit(req, 'reset', 'password', { id: user._id, label: user.email });
    return res.json({ success: true });
};

// @route   PUT /api/auth/password
const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await user.checkPassword(String(currentPassword || '')))) {
        return res.status(400).json({ success: false, error: 'Current password is incorrect' });
    }
    if (!validPassword(newPassword)) {
        return res.status(400).json({ success: false, error: PASSWORD_RULE });
    }
    await user.setPassword(newPassword);
    await user.save();
    res.json({ success: true, token: signToken(user), message: 'Password updated' });
};

const passwordMatches = async (req) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    return user.checkPassword(String(req.body?.password || ''));
};
const logTwoFactor = (req, action) => audit(req, action, 'two-step sign-in', { id: req.user._id, label: req.user.email });

// @route   POST /api/auth/2fa/setup   { password }
const setupTwoFactor = async (req, res) => {
    if (!secrets.ready()) return res.status(503).json({ success: false, error: 'Two-step sign-in is switched off: DATA_KEY is not set on the server' });
    if (req.user.twoFactorEnabled) return res.status(400).json({ success: false, error: 'Two-step sign-in is already on' });
    if (!(await passwordMatches(req))) return res.status(400).json({ success: false, error: 'Password is incorrect' });
    const secret = await twoFactor.begin(req.user._id);
    const account = encodeURIComponent(req.user.email);
    res.json({ success: true, secret, url: `otpauth://totp/KAM%20Global:${account}?secret=${secret}&issuer=KAM%20Global` });
};

// @route   POST /api/auth/2fa/enable   { code }
const enableTwoFactor = async (req, res) => {
    const recovery = await twoFactor.enable(req.user._id, req.body?.code);
    if (!recovery) return res.status(400).json({ success: false, error: 'That code is not right. Check that your phone clock is correct.' });
    await logTwoFactor(req, 'turn on');
    res.json({ success: true, recovery, token: signToken(req.user) });
};

// @route   POST /api/auth/2fa/disable   { password, code }
const disableTwoFactor = async (req, res) => {
    if (!(await passwordMatches(req))) return res.status(400).json({ success: false, error: 'Password is incorrect' });
    const problem = await twoFactor.check(req.user._id, req.body?.code);
    if (problem) return res.status(400).json({ success: false, error: problem });
    await twoFactor.disable(req.user._id);
    await logTwoFactor(req, 'turn off');
    res.json({ success: true });
};

module.exports = { login, me, setPhoto, removePhoto, profile, forgotPassword, resetPassword, changePassword, setupTwoFactor, enableTwoFactor, disableTwoFactor, validPassword, PASSWORD_RULE };
