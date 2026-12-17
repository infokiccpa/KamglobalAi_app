// Contracts signed with a company on a lead, with a reminder before they end.
const mongoose = require('mongoose');
const C = require('../config/crm');
const CrmLead = require('../models/CrmLead');
const CrmContract = require('../models/CrmContract');
const { FinDocument } = require('../models/Finance');
const fin = require('../services/finance');
const { audit } = require('../services/audit');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const FIELDS = ['title', 'startDate', 'endDate', 'value', 'currency', 'noticeDays', 'status', 'note'];

// Only leads this person may see.
const visible = (req, filter = {}) => ({ deletedAt: null, ...filter, ...(req.crmOwners && { owner: { $in: req.crmOwners } }) });
const findLead = (req, id) => (mongoose.isValidObjectId(id) ? CrmLead.findOne(visible(req, { _id: id })) : null);

const save = async (res, contract, body) => {
    FIELDS.forEach((key) => { if (body[key] !== undefined) contract[key] = body[key]; });
    await contract.validate();
    if (contract.endDate < contract.startDate) return fail(res, 400, 'The end date is before the start date');
    if (!C.CURRENCIES.includes(contract.currency)) return fail(res, 400, 'Unsupported currency');
    await contract.save();
    return null;
};

// @route   GET /api/admin/crm/contracts?lead=
const listContracts = async (req, res) => {
    const only = mongoose.isValidObjectId(req.query.lead) ? { _id: req.query.lead } : {};
    const leads = await CrmLead.find(visible(req, only)).select('companyName').lean();
    const names = new Map(leads.map((l) => [String(l._id), l.companyName]));
    const contracts = await CrmContract.find({ lead: { $in: leads.map((l) => l._id) } }).sort({ status: 1, endDate: 1 }).limit(1000).lean();
    // What has been billed so far against each contract, in its own currency (issued invoices less credit notes).
    const billed = new Map();
    const docs = await FinDocument.find({ contract: { $in: contracts.map((c) => c._id) }, status: { $in: ['issued', 'accepted'] }, kind: { $in: ['invoice', 'credit_note'] } }).select('contract kind currency subtotal').lean();
    docs.forEach((d) => billed.set(`${d.contract}-${d.currency}`, (billed.get(`${d.contract}-${d.currency}`) || 0) + (d.kind === 'credit_note' ? -1 : 1) * fin.fromMinor(d.subtotal, d.currency)));
    res.json({ success: true, data: contracts.map((c) => ({ ...c, company: names.get(String(c.lead)), invoiced: billed.get(`${c._id}-${c.currency}`) || 0 })) });
};

// @route   POST /api/admin/crm/leads/:id/contracts
const createContract = async (req, res) => {
    const lead = await findLead(req, req.params.id);
    if (!lead) return fail(res, 404, 'Lead not found');
    const contract = new CrmContract({ lead: lead._id, currency: lead.currency, createdBy: req.user._id });
    const sent = await save(res, contract, req.body || {});
    if (sent) return sent;
    await audit(req, 'create', 'contract', { id: contract._id, label: `${lead.companyName}: ${contract.title}` });
    return res.status(201).json({ success: true, data: contract });
};

// @route   PATCH /api/admin/crm/contracts/:id
const updateContract = async (req, res) => {
    const contract = mongoose.isValidObjectId(req.params.id) ? await CrmContract.findById(req.params.id) : null;
    const lead = contract && await findLead(req, contract.lead);
    if (!lead) return fail(res, 404, 'Contract not found');
    const sent = await save(res, contract, req.body || {});
    if (sent) return sent;
    await audit(req, 'update', 'contract', { id: contract._id, label: `${lead.companyName}: ${contract.title}` });
    return res.json({ success: true, data: contract });
};

module.exports = { listContracts, createContract, updateContract };
