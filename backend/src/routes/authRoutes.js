const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, me, setPhoto, removePhoto, profile, forgotPassword, resetPassword, changePassword, setupTwoFactor, enableTwoFactor, disableTwoFactor } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { success: false, error: 'Too many sign-in attempts. Please wait 15 minutes and try again.' },
});
const twoFactorLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, skipSuccessfulRequests: true });

const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, error: 'Too many attempts. Please wait 15 minutes.' } });
router.post('/forgot', resetLimiter, asyncHandler(forgotPassword));
router.post('/reset', resetLimiter, asyncHandler(resetPassword));
router.post('/login', loginLimiter, asyncHandler(login));
router.post('/2fa/setup', protect, twoFactorLimiter, asyncHandler(setupTwoFactor));
router.post('/2fa/enable', protect, twoFactorLimiter, asyncHandler(enableTwoFactor));
router.post('/2fa/disable', protect, twoFactorLimiter, asyncHandler(disableTwoFactor));
router.get('/me', protect, asyncHandler(me));
router.get('/profile', protect, asyncHandler(profile));
router.put('/photo', protect, asyncHandler(setPhoto));
router.delete('/photo', protect, asyncHandler(removePhoto));
router.put('/password', protect, asyncHandler(changePassword));

module.exports = router;
