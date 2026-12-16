const express = require('express');
const multer = require('multer');
const path = require('path');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { grantFor } = require('../services/access');
const core = require('../controllers/coreController');
const extra = require('../controllers/noticeController');
const { dashboard } = require('../controllers/dashboardController');
const email = require('../controllers/emailController');

const router = express.Router();
router.use(protect);

const superOnly = authorize('super_admin');
// Each block of it is limited to what the person's role may see.
router.get('/dashboard', asyncHandler(dashboard));
// One small attachment, held in memory only until it is sent.
const FILES = ['.pdf', '.jpg', '.jpeg', '.png', '.docx', '.xlsx', '.pptx'];
const attachment = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        const ok = FILES.includes(path.extname(file.originalname).toLowerCase());
        cb(ok ? null : new Error('Only PDF, image and Office files are allowed'), ok);
    },
}).single('file');

// Each record type checks its own permission.
router.get('/email', asyncHandler(email.compose));
router.post('/email', attachment, asyncHandler(email.send));
router.get('/email/settings', superOnly, asyncHandler(email.getSettings));
router.put('/email/settings', superOnly, asyncHandler(email.saveSettings));
router.post('/email/test', superOnly, asyncHandler(email.test));
router.get('/email/log', superOnly, asyncHandler(email.log));
router.get('/search', asyncHandler(extra.search));
router.get('/announcements', asyncHandler(extra.listAnnouncements));
router.post('/announcements', asyncHandler(extra.createAnnouncement));
router.delete('/announcements/:id', asyncHandler(extra.removeAnnouncement));
router.get('/notifications', asyncHandler(core.listNotifications));
router.post('/notifications/read', asyncHandler(core.readNotifications));
router.post('/reminders', superOnly, asyncHandler(core.sendReminders));
router.get('/branches', superOnly, asyncHandler(core.listBranches));
router.post('/branches', superOnly, asyncHandler(core.saveBranch));
router.patch('/branches/:id', superOnly, asyncHandler(core.saveBranch));

router.get('/audit', asyncHandler(async (req, res, next) => ((await grantFor(req.user.role, 'audit')).actions.includes('view')
    ? next()
    : res.status(403).json({ success: false, error: 'You do not have permission for this action' }))), asyncHandler(core.listAudit));

module.exports = router;
