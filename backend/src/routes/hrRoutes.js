const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { rolesWith } = require('../permissions');
const { asyncHandler } = require('../utils/http');
const { privateUpload } = require('../utils/upload');
const { grantFor } = require('../services/access');
const people = require('../controllers/hrController');
const time = require('../controllers/timeController');
const extras = require('../controllers/extrasController');
const imports = require('../controllers/importController');

const router = express.Router();

const upload = privateUpload(people.HR_DIR, 'hr');

router.use(protect, asyncHandler(async (req, _res, next) => {
    const grant = await grantFor(req.user.role, 'hrm');
    req.hr = grant.actions;
    req.hrScope = grant.scope;
    next();
}));

const need = (...permissions) => (req, res, next) => (permissions.every((p) => req.hr.includes(p))
    ? next()
    : res.status(403).json({ success: false, error: 'You do not have permission for this action' }));

// Open to everyone signed in: each handler limits them to their own record unless their role allows more.
router.get('/me', asyncHandler(people.getMe));
router.get('/leave/summary', asyncHandler(time.leaveSummary));
router.post('/leave', asyncHandler(time.applyLeave));
router.patch('/leave/:id', asyncHandler(time.decideLeave));
router.get('/attendance', asyncHandler(time.attendanceMonth));
router.post('/attendance/punch', asyncHandler(time.punch));
router.post('/attendance/correction', asyncHandler(time.requestCorrection));
router.get('/setup', asyncHandler(people.listSetup));
router.get('/employees/:id', asyncHandler(people.getEmployee));
router.get('/employees/:id/private', asyncHandler(people.readPrivate));
router.get('/documents/:id', asyncHandler(people.downloadDocument));

// Reviews, training and timesheets: everyone sees their own.
router.get('/reviews', asyncHandler(extras.listReviews));
router.patch('/reviews/:id', asyncHandler(extras.updateReview));
router.get('/training', asyncHandler(extras.listTraining));
router.get('/timesheets', asyncHandler(extras.listTimesheets));
router.post('/timesheets', asyncHandler(extras.addTimesheet));
router.patch('/timesheets/:id', need('approve'), asyncHandler(extras.decideTimesheet));
router.post('/timesheets/invoice', asyncHandler(extras.invoiceHours));

router.post('/reviews', need('approve'), asyncHandler(extras.createReview));
router.post('/training', need('edit'), asyncHandler(extras.saveTraining));
router.patch('/training/:id', need('edit'), asyncHandler(extras.saveTraining));
router.get('/assets', need('view'), asyncHandler(extras.listAssets));
router.post('/assets', need('edit'), asyncHandler(extras.saveAsset));
router.patch('/assets/:id', need('edit'), asyncHandler(extras.saveAsset));
router.post('/assets/:id/move', need('edit'), asyncHandler(extras.moveAsset));
router.get('/exits', need('view', 'sensitive'), asyncHandler(extras.listExits));
router.post('/exits', need('edit', 'sensitive'), asyncHandler(extras.startExit));
router.patch('/exits/:id', need('edit', 'sensitive'), asyncHandler(extras.updateExit));
router.post('/attendance/import', need('edit'), asyncHandler(extras.importAttendance));
router.post('/employees/import', need('edit'), express.json({ limit: '2mb' }), asyncHandler(imports.importEmployees));

// For people whose role reaches other employees.
router.get('/meta', need('view'), asyncHandler(people.getMeta));
router.get('/employees', need('view'), asyncHandler(people.listEmployees));
router.post('/employees', need('edit'), asyncHandler(people.createEmployee));
router.patch('/employees/:id', need('edit'), asyncHandler(people.updateEmployee));
router.put('/employees/:id/private', need('edit', 'sensitive'), asyncHandler(people.savePrivate));
router.post('/employees/:id/documents', need('edit', 'sensitive'), upload.single('file'), asyncHandler(people.addDocument));
router.delete('/documents/:id', need('edit', 'sensitive'), asyncHandler(people.deleteDocument));
router.get('/expiring', need('view', 'sensitive'), asyncHandler(people.expiring));

router.put('/offer-template', need('edit'), asyncHandler(people.saveOfferTemplate));
router.get('/employees/:id/offer', need('edit'), asyncHandler(people.offerLetter));
router.put('/lists', need('edit'), asyncHandler(people.saveLists));
// Needs access to applications too, so HR rights alone do not reveal applicants.
router.post('/employees/from-application/:id', need('edit'), authorize(...rolesWith('applications')), asyncHandler(people.fromApplication));
router.get('/org', need('view'), asyncHandler(people.orgChart));
router.put('/onboarding', need('edit'), asyncHandler(people.saveOnboarding));
router.post('/employees/:id/checklist', need('edit'), asyncHandler(people.updateChecklist));

router.get('/approvals', need('approve'), asyncHandler(time.approvals));
router.patch('/attendance/:id', need('approve'), asyncHandler(time.decideCorrection));
router.put('/attendance', need('edit'), asyncHandler(time.markAttendance));
router.post('/leave/adjust', need('edit'), asyncHandler(time.adjustLeave));
router.get('/register', need('view'), asyncHandler(time.register));
router.get('/register/export', need('view'), asyncHandler(time.exportRegister));

router.post('/holidays', need('edit'), asyncHandler(people.addHoliday));
router.delete('/holidays/:id', need('edit'), asyncHandler(people.removeHoliday));
router.post('/leave-types', need('edit'), asyncHandler(people.saveLeaveType));
router.patch('/leave-types/:id', need('edit'), asyncHandler(people.saveLeaveType));

module.exports = router;
