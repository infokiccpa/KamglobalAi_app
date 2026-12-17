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
const shifts = require('../controllers/shiftController');
const folks = require('../controllers/peopleController');
const cases = require('../controllers/caseController');
const tax = require('../controllers/taxController');
const growth = require('../controllers/growthController');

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

// Overtime: everyone files their own; approvers decide.
router.get('/overtime', asyncHandler(shifts.listOvertime));
router.post('/overtime', asyncHandler(shifts.addOvertime));
router.patch('/overtime/:id', asyncHandler(shifts.decideOvertime));

// Letters, policies, warnings and celebrations: everyone sees their own; HR manages.
router.get('/letters', asyncHandler(folks.listLetters));
router.post('/letters', asyncHandler(folks.requestLetter));
router.get('/letters/:id', asyncHandler(folks.getLetter));
router.post('/letters/:id/issue', need('edit'), asyncHandler(folks.issueLetter));
router.get('/policies', asyncHandler(folks.listPolicies));
router.post('/policies', need('edit'), asyncHandler(folks.savePolicy));
router.patch('/policies/:id', need('edit'), asyncHandler(folks.savePolicy));
router.post('/policies/:id/acknowledge', asyncHandler(folks.acknowledgePolicy));
router.get('/warnings', asyncHandler(folks.listWarnings));
router.post('/warnings', need('edit', 'sensitive'), asyncHandler(folks.addWarning));
router.patch('/warnings/:id', asyncHandler(folks.answerWarning));
router.delete('/warnings/:id', need('edit', 'sensitive'), asyncHandler(folks.removeWarning));
router.get('/celebrations', asyncHandler(folks.celebrations));

// Tax declarations: everyone files their own; HR with approval rights checks them.
router.get('/declarations', asyncHandler(tax.listDeclarations));
router.put('/declarations', asyncHandler(tax.saveDeclaration));
router.post('/declarations/:id/items/:item/proof', upload.single('file'), asyncHandler(tax.uploadProof));
router.get('/declarations/:id/items/:item/proof', asyncHandler(tax.downloadProof));
router.post('/declarations/:id/submit', asyncHandler(tax.submitDeclaration));
router.patch('/declarations/:id', need('approve', 'sensitive'), asyncHandler(tax.decideDeclaration));

// Skills and 360 feedback: everyone sees their own; HR manages.
router.get('/skills', asyncHandler(growth.skillMatrix));
router.put('/skills/rate', asyncHandler(growth.rateSkill));
router.post('/skills', need('edit'), asyncHandler(growth.addSkill));
router.delete('/skills/:id', need('edit'), asyncHandler(growth.removeSkill));
router.get('/feedback', asyncHandler(growth.listFeedback));
router.post('/feedback', need('approve'), asyncHandler(growth.startFeedback));
router.post('/feedback/:id/respond', asyncHandler(growth.respondFeedback));
router.post('/feedback/:id/close', need('approve'), asyncHandler(growth.closeFeedback));

// Helpdesk: everyone files their own; HR replies.
router.get('/tickets', asyncHandler(cases.listTickets));
router.post('/tickets', asyncHandler(cases.openTicket));
router.post('/tickets/:id/reply', asyncHandler(cases.replyTicket));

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

router.get('/shifts', need('view'), asyncHandler(shifts.listShifts));
router.post('/shifts', need('edit'), asyncHandler(shifts.saveShift));
router.put('/shifts/assign', need('edit'), asyncHandler(shifts.assignShift));
router.patch('/shifts/:id', need('edit'), asyncHandler(shifts.saveShift));
router.get('/roster', need('view'), asyncHandler(shifts.getRoster));
router.put('/roster', need('edit'), asyncHandler(shifts.setRoster));

router.get('/manpower', need('view'), asyncHandler(growth.manpower));
router.put('/manpower', need('edit', 'sensitive'), asyncHandler(growth.savePlan));
router.get('/probation', need('view'), asyncHandler(cases.listProbation));
router.post('/probation/:id', need('approve'), asyncHandler(cases.decideProbation));
router.get('/renewals', need('view', 'sensitive'), asyncHandler(cases.listRenewals));
router.patch('/renewals/:id', need('edit', 'sensitive'), asyncHandler(cases.updateRenewal));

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
