const express = require('express');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { grantFor } = require('../services/access');
const pay = require('../controllers/payController');
const statutory = require('../controllers/statutoryController');

const router = express.Router();

router.use(protect, asyncHandler(async (req, _res, next) => {
    const grant = await grantFor(req.user.role, 'pay');
    req.pay = grant.actions;
    req.payScope = grant.scope;
    next();
}));

const need = (permission) => (req, res, next) => (req.pay.includes(permission)
    ? next()
    : res.status(403).json({ success: false, error: 'You do not have permission for this action' }));

// Everyone signed in may read their own payslips.
router.get('/mine', asyncHandler(pay.myPayslips));
router.get('/mine/annual', asyncHandler(statutory.myAnnual));

router.get('/statutory', need('view'), asyncHandler(statutory.statutory));
router.get('/annual', need('view'), asyncHandler(statutory.annual));
router.get('/loans', need('view'), asyncHandler(pay.listLoans));
router.post('/loans', need('edit'), asyncHandler(pay.createLoan));
router.post('/loans/:id/repay', need('edit'), asyncHandler(pay.repayLoan));
router.get('/setup', need('view'), asyncHandler(pay.getSetup));
router.put('/settings/:branch', need('approve'), asyncHandler(pay.saveSettings));
router.put('/structures/:employee', need('edit'), asyncHandler(pay.saveStructure));
router.get('/runs', need('view'), asyncHandler(pay.listRuns));
router.post('/runs', need('edit'), asyncHandler(pay.createRun));
router.get('/runs/:id', need('view'), asyncHandler(pay.getRun));
router.delete('/runs/:id', need('edit'), asyncHandler(pay.deleteRun));
router.post('/runs/:id/recalculate', need('edit'), asyncHandler(pay.recalculate));
router.put('/runs/:id/extras/:employee', need('edit'), asyncHandler(pay.saveExtras));
router.post('/runs/:id/approve', need('approve'), asyncHandler(pay.approveRun));
router.post('/runs/:id/paid', need('approve'), asyncHandler(pay.markPaid));
router.get('/runs/:id/register', need('view'), asyncHandler(pay.exportRun));
router.get('/runs/:id/bank', need('approve'), asyncHandler(pay.bankFile));

module.exports = router;
