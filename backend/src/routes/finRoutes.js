const express = require('express');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { privateUpload } = require('../utils/upload');
const { grantFor } = require('../services/access');
const sales = require('../controllers/finSalesController');
const spend = require('../controllers/finSpendController');
const reports = require('../controllers/finReportController');
const send = require('../controllers/finSendController');
const books = require('../controllers/finBooksController');
const advances = require('../controllers/finAdvanceController');
const imports = require('../controllers/importController');
const insight = require('../controllers/finInsightController');
const assets = require('../controllers/finAssetController');

const router = express.Router();
// Spreadsheets need a larger body than the site-wide limit; it is parsed only after sign-in is checked.
const bigBody = express.json({ limit: '2mb' });
const upload = privateUpload(spend.FIN_DIR, 'fin');

router.use(protect, asyncHandler(async (req, _res, next) => {
    const grant = await grantFor(req.user.role, 'fin');
    req.fin = grant.actions;
    req.finScope = grant.scope;
    next();
}));

const need = (permission) => (req, res, next) => (req.fin.includes(permission)
    ? next()
    : res.status(403).json({ success: false, error: 'You do not have permission for this action' }));

// Expense claims are open to everyone signed in; each handler limits what they reach.
router.get('/claims/mine', asyncHandler(spend.myClaims));
router.get('/claims', asyncHandler(spend.listClaims));
router.post('/claims', upload.single('file'), asyncHandler(spend.createClaim));
router.patch('/claims/:id', asyncHandler(spend.decideClaim));
router.get('/claims/:id/file', asyncHandler(spend.claimFile));
router.post('/claims/:id/pay', need('edit'), asyncHandler(spend.payClaim));

router.get('/meta', need('view'), asyncHandler(sales.getMeta));
router.get('/overview', need('view'), asyncHandler(reports.overview));
router.get('/statement', need('view'), asyncHandler(insight.statement));
router.get('/ageing', need('view'), asyncHandler(insight.ageing));
router.get('/gst', need('export'), asyncHandler(insight.gst));
router.get('/tds', need('view'), asyncHandler(insight.tds));
router.post('/tds/deposits', need('approve'), asyncHandler(insight.addDeposit));
router.delete('/tds/deposits/:id', need('approve'), asyncHandler(insight.removeDeposit));
router.get('/projects', need('view'), asyncHandler(insight.projects));
router.post('/year-end', need('approve'), asyncHandler(insight.yearEnd));
router.get('/assets', need('view'), asyncHandler(assets.listAssets));
router.post('/assets', need('edit'), asyncHandler(assets.saveAsset));
router.patch('/assets/:id', need('edit'), asyncHandler(assets.saveAsset));
router.post('/assets/:id/dispose', need('approve'), asyncHandler(assets.disposeAsset));
router.get('/assets/:id/schedule', need('view'), asyncHandler(assets.assetSchedule));
router.get('/bank-rules', need('view'), asyncHandler(assets.listRules));
router.post('/bank-rules', need('edit'), asyncHandler(assets.addRule));
router.delete('/bank-rules/:id', need('edit'), asyncHandler(assets.removeRule));
router.get('/reports/:name', need('export'), asyncHandler(reports.exportRegister));
router.get('/bank', need('view'), asyncHandler(books.listBank));
router.post('/bank/import', need('edit'), asyncHandler(books.importBank));
router.patch('/bank/:id', need('edit'), asyncHandler(books.matchBank));
router.get('/budgets', need('view'), asyncHandler(books.listBudgets));
router.post('/budgets', need('approve'), asyncHandler(books.saveBudget));
router.delete('/budgets/:id', need('approve'), asyncHandler(books.removeBudget));
router.get('/books', need('export'), asyncHandler(books.getBooks));
router.post('/journals', need('approve'), asyncHandler(books.addJournal));
router.get('/documents/:id/einvoice', need('export'), asyncHandler(books.einvoice));
router.put('/documents/:id/irn', need('edit'), asyncHandler(books.saveIrn));
router.get('/rates', need('view'), asyncHandler(sales.listRates));
router.post('/rates', need('approve'), asyncHandler(sales.saveRate));
router.put('/company/:branch', need('approve'), asyncHandler(sales.saveCompany));

router.get('/advances', need('view'), asyncHandler(advances.listAdvances));
router.post('/advances', need('edit'), asyncHandler(advances.createAdvance));
router.post('/advances/:id/apply', need('edit'), asyncHandler(advances.applyAdvance));
router.delete('/advances/uses/:id', need('edit'), asyncHandler(advances.removeUse));
router.post('/parties/import', need('edit'), bigBody, asyncHandler(imports.importParties));
router.post('/opening-invoices', need('edit'), bigBody, asyncHandler(imports.importOpening));
router.get('/parties', need('view'), asyncHandler(sales.listParties));
router.post('/parties', need('edit'), asyncHandler(sales.saveParty));
router.patch('/parties/:id', need('edit'), asyncHandler(sales.saveParty));
router.get('/won-leads', need('edit'), asyncHandler(sales.wonLeads));
router.get('/contracts', need('view'), asyncHandler(sales.customerContracts));
router.post('/parties/from-lead/:id', need('edit'), asyncHandler(sales.customerFromLead));

router.get('/documents', need('view'), asyncHandler(sales.listDocuments));
router.post('/documents', need('edit'), asyncHandler(sales.createDocument));
router.get('/documents/:id', need('view'), asyncHandler(sales.getDocument));
router.patch('/documents/:id', need('edit'), asyncHandler(sales.updateDocument));
router.delete('/documents/:id', need('edit'), asyncHandler(sales.deleteDocument));
router.post('/documents/:id/issue', need('approve'), asyncHandler(sales.issueDocument));
router.post('/documents/:id/cancel', need('approve'), asyncHandler(sales.cancelDocument));
router.post('/documents/:id/answer', need('edit'), asyncHandler(sales.answerQuote));
router.post('/documents/:id/convert', need('edit'), asyncHandler(sales.convertQuote));
router.post('/documents/:id/revise', need('edit'), asyncHandler(sales.reviseQuote));
router.post('/documents/:id/credit-note', need('edit'), asyncHandler(sales.creditNote));
router.post('/documents/:id/payments', need('edit'), asyncHandler(sales.receivePayment));
router.post('/payments/:id/void', need('approve'), asyncHandler(sales.voidPayment));

router.post('/documents/:id/email', need('edit'), asyncHandler(send.emailDocument));
router.post('/documents/:id/repeat', need('edit'), asyncHandler(send.repeatInvoice));
router.get('/recurring', need('view'), asyncHandler(send.listRecurring));
router.post('/recurring/:id/stop', need('edit'), asyncHandler(send.stopRecurring));

router.get('/bills', need('view'), asyncHandler(spend.listBills));
router.post('/bills', need('edit'), upload.single('file'), asyncHandler(spend.createBill));
router.get('/bills/:id/file', need('view'), asyncHandler(spend.billFile));
router.post('/bills/:id/approval', need('approve'), asyncHandler(spend.decideBill));
router.post('/bills/:id/debit-note', need('edit'), asyncHandler(spend.debitNote));
router.post('/bills/:id/cancel', need('approve'), asyncHandler(spend.cancelBill));
router.post('/bills/:id/payments', need('edit'), asyncHandler(spend.payBill));

module.exports = router;
