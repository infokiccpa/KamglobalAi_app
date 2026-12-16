const User = require('../models/User');
const { signToken } = require('../middleware/auth');
const { sessionUser } = require('../services/access');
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

module.exports = { login, me, changePassword, setupTwoFactor, enableTwoFactor, disableTwoFactor, validPassword, PASSWORD_RULE };
