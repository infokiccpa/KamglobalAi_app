const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { grantFor } = require('../services/access');
const core = require('../controllers/coreController');

const router = express.Router();
router.use(protect);

const superOnly = authorize('super_admin');
router.get('/branches', superOnly, asyncHandler(core.listBranches));
router.post('/branches', superOnly, asyncHandler(core.saveBranch));
router.patch('/branches/:id', superOnly, asyncHandler(core.saveBranch));

router.get('/audit', asyncHandler(async (req, res, next) => ((await grantFor(req.user.role, 'audit')).actions.includes('view')
    ? next()
    : res.status(403).json({ success: false, error: 'You do not have permission for this action' }))), asyncHandler(core.listAudit));

module.exports = router;
