const express = require('express');
const rateLimit = require('express-rate-limit');
const { asyncHandler } = require('../utils/http');
const offers = require('../controllers/offerController');

const router = express.Router();

router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, error: 'Too many attempts. Please wait 15 minutes.' } }));
router.get('/:token', asyncHandler(offers.readPublic));
router.post('/:token', asyncHandler(offers.respond));

module.exports = router;
