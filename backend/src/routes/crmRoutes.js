const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { rolesWith } = require('../permissions');
const { grantFor, visibleOwners } = require('../services/access');
const { loadLists } = require('../services/crmLists');
const crm = require('../controllers/crmController');
const settings = require('../controllers/crmSettingsController');
const contracts = require('../controllers/crmContractController');
const targets = require('../controllers/crmTargetController');

const router = express.Router();

const need = (permission) => (req, res, next) => (req.crm.includes(permission)
    ? next()
    : res.status(403).json({ success: false, error: 'You do not have permission for this action' }));

router.use(protect, asyncHandler(async (req, _res, next) => {
    const grant = await grantFor(req.user.role, 'crm');
    req.crm = grant.actions;
    // null = every record; otherwise only records owned by these users.
    req.crmOwners = await visibleOwners(req.user, grant.scope);
    await loadLists();
    next();
}));

// Roles and dropdown lists are managed by Super Admin only.
const superOnly = authorize('super_admin');
router.get('/roles', superOnly, asyncHandler(settings.listRoles));
router.post('/roles', superOnly, asyncHandler(settings.createRole));
router.patch('/roles/:key', superOnly, asyncHandler(settings.updateRole));
router.delete('/roles/:key', superOnly, asyncHandler(settings.deleteRole));
router.get('/settings', superOnly, settings.getSettings);
router.put('/settings', superOnly, asyncHandler(settings.saveSettings));

router.use(need('view'));
const write = need('edit');

router.get('/meta', asyncHandler(crm.getMeta));
router.get('/summary', asyncHandler(crm.getSummary));
router.get('/pipeline', asyncHandler(crm.getPipeline));
router.get('/leads', asyncHandler(crm.listLeads));
router.get('/leads/export', need('export'), asyncHandler(crm.exportLeads));
router.post('/leads', write, asyncHandler(crm.createLead));
// Spreadsheets need a larger body than the site-wide limit; it is parsed only after sign-in is checked.
router.post('/leads/assign', write, asyncHandler(crm.assignLeads));
router.post('/leads/import', write, express.json({ limit: '5mb' }), asyncHandler(crm.importLeads));
// Needs enquiry access too, so a CRM-only role cannot read website enquiries this way.
router.post('/enquiries/:id/lead', write, authorize(...rolesWith('enquiries')), asyncHandler(crm.leadFromEnquiry));
router.get('/leads/:id', asyncHandler(crm.getLead));
router.patch('/leads/:id', write, asyncHandler(crm.updateLead));
router.delete('/leads/:id', need('delete'), asyncHandler(crm.deleteLead));
router.post('/leads/:id/activities', write, asyncHandler(crm.addActivity));
router.post('/leads/:id/deals', write, asyncHandler(crm.createDeal));
router.get('/targets', asyncHandler(targets.listTargets));
// The controller also checks that the person manages others.
router.post('/targets', asyncHandler(targets.saveTarget));
router.get('/contracts', asyncHandler(contracts.listContracts));
router.post('/leads/:id/contracts', write, asyncHandler(contracts.createContract));
router.patch('/contracts/:id', write, asyncHandler(contracts.updateContract));
router.get('/deals', asyncHandler(crm.listDeals));
router.patch('/deals/:id', write, asyncHandler(crm.updateDeal));

module.exports = router;
