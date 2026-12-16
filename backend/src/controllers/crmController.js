const mongoose = require('mongoose');
const CrmLead = require('../models/CrmLead');
const CrmDeal = require('../models/CrmDeal');
const CrmActivity = require('../models/CrmActivity');
const CrmCounter = require('../models/CrmCounter');
const User = require('../models/User');
const Contact = require('../models/Contact');
const C = require('../config/crm');
const { rolesWithAction } = require('../services/access');
const { audit, diff } = require('../services/audit');
const { escapeRegex } = require('../utils/http');
const notify = require('../services/notify');

// A function, because the stage list can be changed while the server runs.
const openStages = () => C.STAGES.filter((s) => s !== 'Won' && s !== 'Lost');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEXT_FIELDS = [
    'companyName', 'website', 'industry', 'country', 'region', 'location', 'opportunity', 'contactPerson',
    'designation', 'email', 'phone', 'linkedin', 'notes', 'serialNo', 'nextAction', 'lostReason',
];

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const companyKey = (v) => String(v || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const phoneKey = (v) => String(v || '').replace(/\D/g, '');
const decimals = (currency) =>
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
const round = (n, currency) => {
    const factor = 10 ** decimals(currency);
    return Math.round(n * factor) / factor;
};
const amount = (v, currency = 'USD') => {
    const n = Number(String(v ?? '').replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? round(n, currency) : 0;
};
const months = (v) => Math.min(600, Math.max(1, Math.round(Number(v)) || 12));
const annualValue = (value, duration, billing = 'recurring', currency = 'USD') =>
    (billing === 'one_time' ? 0 : round((value * 12) / months(duration), currency));
const dateOrNull = (v) => {
    const d = v ? new Date(v) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
};

// Case- and punctuation-insensitive match against a fixed list; unknown values become the fallback.
const squash = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const pick = (list, value, fallback) => {
    const find = (wanted) => list.find((item) => squash(item) === wanted);
    return find(squash(value)) || find(squash(C.ALIASES[squash(value)])) || fallback;
};

const log = (req, lead, type, text) =>
    CrmActivity.create({ lead, type, text, by: req.user._id, byName: req.user.name });

// Tells a person that someone else has given them leads.
const tellOwner = (req, owner, title, detail, link) => {
    if (owner && String(owner) !== String(req.user._id)) notify.toUser(owner, title, [detail], link);
};

/*
 * Stage, lead status and current status describe the same outcome, so a change to one is carried
 * to the others. When several change at once the stage wins.
 */
const syncOutcome = (lead, changed) => {
    let outcome;
    if (changed.stage) outcome = lead.stage;
    else if (changed.leadStatus) outcome = lead.leadStatus;
    else if (changed.currentStatus) outcome = lead.currentStatus.replace('Project ', '');
    else return;

    if (outcome === 'Won' || outcome === 'Lost') {
        lead.stage = outcome;
        lead.leadStatus = outcome;
        lead.currentStatus = `Project ${outcome}`;
        lead.nextFollowupAt = null;
        return;
    }
    // Reopening a closed lead.
    if (['Won', 'Lost'].includes(lead.stage)) lead.stage = 'Qualified';
    if (['Won', 'Lost'].includes(lead.leadStatus)) lead.leadStatus = 'Warm';
    if (lead.currentStatus.startsWith('Project ')) lead.currentStatus = 'Follow-Up in Progress';
};

// Copies request fields onto a lead. Returns an error message, or nothing when the input is fine.
const applyLead = (lead, body) => {
    for (const key of TEXT_FIELDS) {
        if (body[key] !== undefined) lead[key] = String(body[key] ?? '').trim();
    }
    if (!lead.companyName) return 'Company name is required';
    if (body.email && !EMAIL_RE.test(lead.email)) return 'Enter a valid email address';

    const before = { stage: lead.stage, leadStatus: lead.leadStatus, currentStatus: lead.currentStatus };
    if (body.source !== undefined) lead.source = pick(C.SOURCES, body.source, 'Others');
    if (body.stage !== undefined) lead.stage = pick(C.STAGES, body.stage, lead.stage);
    if (body.leadStatus !== undefined) lead.leadStatus = pick(C.LEAD_STATUSES, body.leadStatus, lead.leadStatus);
    if (body.currentStatus !== undefined) {
        lead.currentStatus = pick(C.CURRENT_STATUSES, body.currentStatus, lead.currentStatus);
    }
    if (body.contacts !== undefined) {
        if (!Array.isArray(body.contacts) || body.contacts.length > 30) return 'A lead can have at most 30 more contacts';
        const people = body.contacts.map((c) => Object.fromEntries(['name', 'designation', 'email', 'phone'].map((k) => [k, String(c?.[k] ?? '').trim()])));
        if (people.some((c) => !c.name)) return 'Give each contact a name';
        if (people.some((c) => c.email && !EMAIL_RE.test(c.email))) return 'Enter a valid email address for each contact';
        lead.contacts = people;
    }
    if (body.services !== undefined) {
        const list = Array.isArray(body.services) ? body.services : String(body.services).split(',');
        lead.services = list.map((s) => String(s).trim()).filter(Boolean).slice(0, 20);
    }
    if (body.currency !== undefined && body.currency !== '') {
        const currency = String(body.currency).trim().toUpperCase();
        if (!C.CURRENCIES.includes(currency)) return `Unsupported currency: ${currency}`;
        lead.currency = currency;
    }
    if (body.contractValue !== undefined) lead.contractValue = amount(body.contractValue, lead.currency);
    if (body.orderBook !== undefined) lead.orderBook = amount(body.orderBook, lead.currency);
    if (body.durationMonths !== undefined) lead.durationMonths = months(body.durationMonths);
    if (body.nextFollowupAt !== undefined) lead.nextFollowupAt = dateOrNull(body.nextFollowupAt);

    syncOutcome(lead, {
        stage: lead.stage !== before.stage,
        leadStatus: lead.leadStatus !== before.leadStatus,
        currentStatus: lead.currentStatus !== before.currentStatus,
    });
    if (lead.stage !== before.stage) lead.stageChangedAt = new Date();
    lead.acv = annualValue(lead.contractValue, lead.durationMonths, 'recurring', lead.currency);
    lead.companyKey = companyKey(lead.companyName);
    lead.phoneKey = phoneKey(lead.phone);
    return undefined;
};

const findDuplicate = (lead) => {
    const or = [{ companyKey: lead.companyKey }];
    if (lead.phoneKey) or.push({ phoneKey: lead.phoneKey });
    return CrmLead.findOne({ deletedAt: null, _id: { $ne: lead._id }, $or: or });
};

const duplicateMessage = (dup, lead) =>
    `${dup.companyKey === lead.companyKey ? 'This company' : 'This phone number'} is already on lead ${dup.leadId} (${dup.companyName})`;

// Restricts a filter to the owners this person may see.
const scoped = (req, filter = {}) => (req.crmOwners ? { $and: [filter, { owner: { $in: req.crmOwners } }] } : filter);
const sees = (req, ownerId) => !req.crmOwners || req.crmOwners.some((id) => String(id) === String(ownerId));
const visibleLeadIds = (req, filter = { deletedAt: null }) => CrmLead.distinct('_id', scoped(req, filter));

const leadFilter = (query) => {
    const filter = { deletedAt: null };
    if (C.STAGES.includes(query.stage)) filter.stage = query.stage;
    if (C.LEAD_STATUSES.includes(query.status)) filter.leadStatus = query.status;
    if (C.SOURCES.includes(query.source)) filter.source = query.source;
    if (mongoose.isValidObjectId(query.owner)) filter.owner = new mongoose.Types.ObjectId(String(query.owner));
    if (query.followup) {
        filter.stage = { $in: openStages() };
        const now = new Date();
        if (query.followup === 'overdue') filter.nextFollowupAt = { $ne: null, $lt: now };
        else if (query.followup === 'upcoming') filter.nextFollowupAt = { $gte: now };
        else filter.nextFollowupAt = { $ne: null };
    }
    const from = dateOrNull(query.from);
    const to = dateOrNull(query.to);
    if (from || to) {
        filter.createdAt = {};
        if (from) filter.createdAt.$gte = from;
        if (to) filter.createdAt.$lte = new Date(to.getTime() + 86400000 - 1);
    }
    if (query.q) {
        const re = new RegExp(escapeRegex(String(query.q).slice(0, 80)), 'i');
        filter.$or = [{ companyName: re }, { contactPerson: re }, { email: re }, { phone: re }, { leadId: re }, { country: re }];
    }
    return filter;
};

// A lead outside someone's scope is reported as not found.
const findLead = async (req, id) =>
    (mongoose.isValidObjectId(id) ? CrmLead.findOne(scoped(req, { _id: id, deletedAt: null })) : null);

// A lead may only be given to an active person who can edit leads, within the giver's own scope.
const canOwn = async (req, id) => mongoose.isValidObjectId(id) && sees(req, id)
    && Boolean(await User.exists({ _id: id, active: true, role: { $in: await rolesWithAction('crm', 'edit') } }));

const AUDITED_LEAD = ['companyName', 'contactPerson', 'email', 'phone', 'owner', 'stage', 'leadStatus', 'contractValue', 'currency'];
const auditLead = (req, action, lead, changes) =>
    audit(req, action, 'lead', { id: lead._id, label: `${lead.leadId} ${lead.companyName}` }, changes);

// @route   GET /api/admin/crm/meta
const getMeta = async (req, res) => {
    const owners = await User.find({
        active: true,
        role: { $in: await rolesWithAction('crm', 'edit') },
        ...(req.crmOwners ? { _id: { $in: req.crmOwners } } : {}),
    }).select('name').sort({ name: 1 });
    res.json({
        success: true,
        data: {
            stages: C.STAGES,
            leadStatuses: C.LEAD_STATUSES,
            currentStatuses: C.CURRENT_STATUSES,
            sources: C.SOURCES,
            services: C.SERVICES,
            currencies: C.CURRENCIES,
            dealStatuses: C.DEAL_STATUSES,
            billingModels: C.BILLING_MODELS,
            activityTypes: C.ACTIVITY_TYPES,
            owners: owners.map((u) => ({ _id: u._id, name: u.name })),
            seesAll: !req.crmOwners,
        },
    });
};

// @route   GET /api/admin/crm/leads
const listLeads = async (req, res) => {
    const filter = scoped(req, leadFilter(req.query));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const page = Math.max(1, Number(req.query.page) || 1);
    const sort = req.query.followup ? { nextFollowupAt: 1 } : { createdAt: -1, _id: -1 };
    const [total, data] = await Promise.all([
        CrmLead.countDocuments(filter),
        CrmLead.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate('owner', 'name'),
    ]);
    res.json({ success: true, total, page, pages: Math.max(1, Math.ceil(total / limit)), data });
};

// @route   GET /api/admin/crm/leads/export
const exportLeads = async (req, res) => {
    const data = await CrmLead.find(scoped(req, leadFilter(req.query))).sort({ createdAt: -1 }).limit(20000).populate('owner', 'name');
    res.json({ success: true, data });
};

// @route   GET /api/admin/crm/pipeline
const getPipeline = async (req, res) => {
    const data = await CrmLead.find(scoped(req, leadFilter(req.query)))
        .sort({ updatedAt: -1 })
        .limit(2000)
        .select('leadId companyName contactPerson stage acv currency stageChangedAt owner')
        .populate('owner', 'name');
    res.json({ success: true, data });
};

// @route   POST /api/admin/crm/leads
const createLead = async (req, res) => {
    const body = req.body || {};
    const lead = new CrmLead({ owner: req.user._id });
    const problem = applyLead(lead, body);
    if (problem) return fail(res, 400, problem);
    if (body.owner) {
        if (!(await canOwn(req, body.owner))) return fail(res, 400, 'Choose a valid owner');
        lead.owner = body.owner;
    }
    const dup = await findDuplicate(lead);
    // The details of a colleague's lead are not revealed.
    if (dup) return fail(res, 409, sees(req, dup.owner) ? duplicateMessage(dup, lead) : 'This company or phone number is already with another salesperson. Ask your manager.');

    [lead.leadId] = await CrmCounter.reserve('lead', 'KG-LD');
    await lead.save();
    await log(req, lead._id, 'created', 'Lead created');
    tellOwner(req, lead.owner, `New lead for you: ${lead.companyName}`, `${req.user.name} assigned it to you.`, `/admin/crm/leads/${lead._id}`);
    await auditLead(req, 'create', lead);
    res.status(201).json({ success: true, data: lead });
};

// @route   POST /api/admin/crm/leads/import
const importLeads = async (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) return fail(res, 400, 'The file has no rows to import');
    if (rows.length > 5000) return fail(res, 400, 'Import at most 5,000 rows at a time');

    const existing = await CrmLead.find({ deletedAt: null }).select('companyKey phoneKey email').lean();
    const seen = {
        company: new Set(existing.map((l) => l.companyKey)),
        phone: new Set(existing.map((l) => l.phoneKey).filter(Boolean)),
        email: new Set(existing.map((l) => l.email).filter(Boolean)),
    };

    const accepted = [];
    const errors = [];
    let duplicates = 0;
    for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i] || {};
        const rowNumber = Number(row.row) || i + 2;
        const lead = new CrmLead({ owner: req.user._id, nextAction: 'Initial outreach' });
        const problem = applyLead(lead, row);
        // Free text in a status column is kept in the remarks rather than lost.
        const unknown = [['Current status', C.CURRENT_STATUSES, row.currentStatus], ['Lead status', C.LEAD_STATUSES, row.leadStatus]]
            .filter(([, list, value]) => value && !pick(list, value))
            .map(([title, , value]) => `${title}: ${value}`);
        if (unknown.length) lead.notes = [lead.notes, ...unknown].filter(Boolean).join('\n');
        // leadId is assigned after all rows are checked, so it is left out of this validation.
        const invalid = problem || Object.entries(lead.validateSync()?.errors || {})
            .filter(([path]) => path !== 'leadId')
            .map(([, e]) => e.message)[0];
        if (invalid) {
            errors.push({ row: rowNumber, reason: invalid });
            continue;
        }
        if (seen.company.has(lead.companyKey)
            || (lead.phoneKey && seen.phone.has(lead.phoneKey))
            || (lead.email && seen.email.has(lead.email))) {
            duplicates += 1;
            errors.push({ row: rowNumber, reason: `Duplicate company, phone or email (${lead.companyName})` });
            continue;
        }
        seen.company.add(lead.companyKey);
        if (lead.phoneKey) seen.phone.add(lead.phoneKey);
        if (lead.email) seen.email.add(lead.email);
        accepted.push(lead);
    }

    let imported = 0;
    if (accepted.length) {
        const ids = await CrmCounter.reserve('lead', 'KG-LD', accepted.length);
        accepted.forEach((lead, i) => { lead.leadId = ids[i]; });
        const saved = await CrmLead.insertMany(accepted);
        imported = saved.length;
        await CrmActivity.insertMany(saved.map((l) => ({
            lead: l._id, type: 'created', text: 'Imported from spreadsheet', by: req.user._id, byName: req.user.name,
        })));
    }
    if (imported) await audit(req, 'import', 'lead', { label: `${imported} leads imported from a spreadsheet` });
    res.json({ success: true, data: { total: rows.length, imported, duplicates, errors } });
};

// @route   POST /api/admin/crm/enquiries/:id/lead
// Creates a lead from a website enquiry. Safe to repeat: the same enquiry always leads to the same record,
// and an enquiry from someone already in the CRM is added to their lead instead of creating a second one.
const leadFromEnquiry = async (req, res) => {
    const enquiry = mongoose.isValidObjectId(req.params.id) ? await Contact.findById(req.params.id) : null;
    if (!enquiry) return fail(res, 404, 'Enquiry not found');
    const theirs = (lead) => (sees(req, lead.owner)
        ? res.json({ success: true, data: lead, created: false })
        : fail(res, 409, 'This enquiry is already with another salesperson. Ask your manager.'));
    const linked = await CrmLead.findOne({ deletedAt: null, enquiries: enquiry._id });
    if (linked) return theirs(linked);

    const email = String(enquiry.email || '').trim().toLowerCase();
    const same = [{ email }];
    if (companyKey(enquiry.company)) same.push({ companyKey: companyKey(enquiry.company) });
    if (phoneKey(enquiry.phone)) same.push({ phoneKey: phoneKey(enquiry.phone) });
    const note = [enquiry.subject, enquiry.message].filter(Boolean).join('\n').slice(0, 5000);

    const existing = await CrmLead.findOne({ deletedAt: null, $or: same });
    if (existing) {
        existing.enquiries.push(enquiry._id);
        await existing.save();
        await log(req, existing._id, 'email', `Website enquiry: ${note}`.slice(0, 5000));
        return theirs(existing);
    }

    const lead = new CrmLead({ owner: req.user._id, enquiries: [enquiry._id] });
    // People who write without a company are listed under their own name.
    let companyName = String(enquiry.company || enquiry.name).trim().slice(0, 200);
    if (!enquiry.company && (await CrmLead.exists({ deletedAt: null, companyKey: companyKey(companyName) }))) {
        companyName = `${companyName} (${email})`.slice(0, 200);
    }
    const problem = applyLead(lead, {
        companyName,
        contactPerson: String(enquiry.name).slice(0, 200),
        email: email.slice(0, 200),
        phone: String(enquiry.phone || '').slice(0, 60),
        country: String(enquiry.country || '').slice(0, 200),
        source: 'Website Form',
        leadStatus: 'Warm',
        opportunity: String(enquiry.subject || '').slice(0, 500),
        notes: String(enquiry.message || '').slice(0, 5000),
        nextAction: 'Reply to website enquiry',
        nextFollowupAt: new Date(Date.now() + 86400000),
    });
    if (problem) return fail(res, 400, problem);

    [lead.leadId] = await CrmCounter.reserve('lead', 'KG-LD');
    await lead.save();
    await log(req, lead._id, 'created', 'Created from a website enquiry');
    await auditLead(req, 'create', lead);
    res.status(201).json({ success: true, data: lead, created: true });
};

// @route   GET /api/admin/crm/leads/:id
const getLead = async (req, res) => {
    const lead = await findLead(req, req.params.id);
    if (!lead) return fail(res, 404, 'Lead not found');
    const [activities, deals] = await Promise.all([
        CrmActivity.find({ lead: lead._id }).sort({ createdAt: -1, _id: -1 }).limit(200),
        CrmDeal.find({ lead: lead._id }).sort({ createdAt: -1 }),
    ]);
    res.json({ success: true, data: { lead, activities, deals } });
};

// @route   PATCH /api/admin/crm/leads/:id
const updateLead = async (req, res) => {
    const body = req.body || {};
    const lead = await findLead(req, req.params.id);
    if (!lead) return fail(res, 404, 'Lead not found');
    const before = lead.toObject();
    const previous = {
        stage: lead.stage, owner: String(lead.owner || ''), companyKey: lead.companyKey, phoneKey: lead.phoneKey,
    };

    const problem = applyLead(lead, body);
    if (problem) return fail(res, 400, problem);
    if (body.owner !== undefined && String(body.owner || '') !== previous.owner) {
        if (body.owner && !(await canOwn(req, body.owner))) return fail(res, 400, 'Choose a valid owner');
        if (!body.owner && req.crmOwners) return fail(res, 400, 'A lead must have an owner');
        lead.owner = body.owner || null;
    }
    if (lead.companyKey !== previous.companyKey || lead.phoneKey !== previous.phoneKey) {
        const dup = await findDuplicate(lead);
        if (dup) return fail(res, 409, sees(req, dup.owner) ? duplicateMessage(dup, lead) : 'This company or phone number is already with another salesperson. Ask your manager.');
    }

    await lead.save();
    const changes = diff(before, lead.toObject(), AUDITED_LEAD);
    if (changes.length) await auditLead(req, 'update', lead, changes);
    if (lead.stage !== previous.stage) await log(req, lead._id, 'stage', `${previous.stage} → ${lead.stage}`);
    else await log(req, lead._id, 'update', 'Details updated');
    if (String(lead.owner || '') !== previous.owner) {
        const owner = lead.owner ? await User.findById(lead.owner).select('name') : null;
        await log(req, lead._id, 'assignment', owner ? `Assigned to ${owner.name}` : 'Owner removed');
        tellOwner(req, lead.owner, `New lead for you: ${lead.companyName}`, `${req.user.name} assigned it to you.`, `/admin/crm/leads/${lead._id}`);
    }
    res.json({ success: true, data: lead });
};

// @route   DELETE /api/admin/crm/leads/:id  (soft delete)
const assignLeads = async (req, res) => {
    const { ids, owner } = req.body || {};
    if (!Array.isArray(ids) || !ids.length || ids.length > 500) return fail(res, 400, 'Select up to 500 leads');
    if (!(await canOwn(req, owner))) return fail(res, 400, 'Choose a valid owner');
    const to = await User.findById(owner).select('name');
    const leads = await CrmLead.find(scoped(req, { _id: { $in: ids.filter((id) => mongoose.isValidObjectId(id)) }, deletedAt: null }));
    const moving = leads.filter((lead) => String(lead.owner || '') !== String(to._id));
    for (const lead of moving) {
        await CrmLead.updateOne({ _id: lead._id }, { owner: to._id });
        await log(req, lead._id, 'assignment', `Assigned to ${to.name}`);
    }
    if (moving.length) {
        tellOwner(req, to._id, `${moving.length} lead(s) assigned to you`, moving.slice(0, 10).map((l) => l.companyName).join(', '), '/admin/crm/leads');
        await audit(req, 'assign', 'lead', { label: `${moving.length} lead(s) to ${to.name}: ${moving.slice(0, 20).map((l) => l.leadId).join(', ')}` });
    }
    res.json({ success: true, data: { assigned: moving.length } });
};

const deleteLead = async (req, res) => {
    const lead = await findLead(req, req.params.id);
    if (!lead) return fail(res, 404, 'Lead not found');
    lead.deletedAt = new Date();
    await lead.save();
    await log(req, lead._id, 'delete', 'Lead deleted');
    await auditLead(req, 'delete', lead);
    res.json({ success: true });
};

// @route   POST /api/admin/crm/leads/:id/activities
const addActivity = async (req, res) => {
    const { type = 'note', text = '', nextFollowupAt, nextAction } = req.body || {};
    const lead = await findLead(req, req.params.id);
    if (!lead) return fail(res, 404, 'Lead not found');
    if (!C.ACTIVITY_TYPES.includes(type)) return fail(res, 400, 'Invalid activity type');
    if (!String(text).trim()) return fail(res, 400, 'Write what happened');

    const next = dateOrNull(nextFollowupAt);
    const open = openStages().includes(lead.stage);
    if (open && !next && ['call', 'meeting', 'follow_up'].includes(type)) {
        return fail(res, 400, 'Set the next follow-up date for calls, meetings and follow-ups');
    }
    if (next && open) {
        lead.nextFollowupAt = next;
        if (nextAction !== undefined) lead.nextAction = String(nextAction).trim().slice(0, 500);
        await lead.save();
    }
    const activity = await log(req, lead._id, type, String(text).trim().slice(0, 5000));
    res.status(201).json({ success: true, data: activity });
};

// @route   POST /api/admin/crm/leads/:id/deals
const createDeal = async (req, res) => {
    const body = req.body || {};
    const lead = await findLead(req, req.params.id);
    if (!lead) return fail(res, 404, 'Lead not found');

    const service = String(body.service || lead.services[0] || '').trim().slice(0, 120);
    const clash = await CrmDeal.findOne({ lead: lead._id, service, status: { $in: ['draft', 'active', 'renewal_pending'] } });
    if (clash) return fail(res, 409, `Deal ${clash.dealId} already covers this service for the company`);

    const currency = String(body.currency || lead.currency).toUpperCase();
    if (!C.CURRENCIES.includes(currency)) return fail(res, 400, `Unsupported currency: ${currency}`);
    const contractValue = amount(body.contractValue || lead.contractValue, currency);
    if (!contractValue) return fail(res, 400, 'Enter the contract value');
    const durationMonths = months(body.durationMonths || lead.durationMonths);
    const billingModel = C.BILLING_MODELS.includes(body.billingModel) ? body.billingModel : 'recurring';

    const [dealId] = await CrmCounter.reserve('deal', 'KG-DL');
    const deal = await CrmDeal.create({
        dealId,
        lead: lead._id,
        companyName: lead.companyName,
        service,
        contractValue,
        currency,
        durationMonths,
        billingModel,
        acv: annualValue(contractValue, durationMonths, billingModel, currency),
        startDate: dateOrNull(body.startDate) || new Date(),
        owner: lead.owner || req.user._id,
        notes: String(body.notes || '').slice(0, 5000),
    });

    if (lead.stage !== 'Won') {
        const from = lead.stage;
        applyLead(lead, { stage: 'Won' });
        await lead.save();
        await log(req, lead._id, 'stage', `${from} → Won`);
    }
    await log(req, lead._id, 'deal', `Deal ${dealId} created: ${currency} ${contractValue}`);
    await audit(req, 'create', 'deal', { id: deal._id, label: `${dealId} ${lead.companyName}: ${currency} ${contractValue}` });
    res.status(201).json({ success: true, data: deal });
};

// @route   GET /api/admin/crm/deals
const listDeals = async (req, res) => {
    const filter = { lead: { $in: await visibleLeadIds(req) } };
    if (C.DEAL_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    const data = await CrmDeal.find(filter).sort({ createdAt: -1 }).limit(1000).populate('owner', 'name');
    res.json({ success: true, data });
};

// @route   PATCH /api/admin/crm/deals/:id
const updateDeal = async (req, res) => {
    const { status } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Deal not found');
    if (!C.DEAL_STATUSES.includes(status)) return fail(res, 400, 'Invalid status');
    const deal = await CrmDeal.findOne({ _id: req.params.id, lead: { $in: await visibleLeadIds(req) } });
    if (!deal) return fail(res, 404, 'Deal not found');
    const from = deal.status;
    deal.status = status;
    await deal.save();
    await audit(req, 'update', 'deal', { id: deal._id, label: `${deal.dealId} ${deal.companyName}` }, diff({ status: from }, { status }, ['status']));
    await log(req, deal.lead, 'deal', `Deal ${deal.dealId} is now ${status.replace('_', ' ')}`);
    res.json({ success: true, data: deal });
};

// @route   GET /api/admin/crm/summary
const getSummary = async (req, res) => {
    const filter = leadFilter({ from: req.query.from, to: req.query.to, owner: req.query.owner });
    const leads = await CrmLead.find(scoped(req, filter))
        .select('stage leadStatus source country acv currency owner nextFollowupAt')
        .populate('owner', 'name')
        .lean();
    const leadIds = await visibleLeadIds(req, leadFilter({ owner: req.query.owner }));
    const dealFilter = { status: { $ne: 'cancelled' }, lead: { $in: leadIds } };
    if (filter.createdAt) dealFilter.createdAt = filter.createdAt;
    const deals = await CrmDeal.find(dealFilter).select('acv currency').lean();

    // Totals are kept per currency; different currencies are never added together.
    const byCurrency = (items) => items.reduce((out, item) => {
        if (item.acv) out[item.currency] = round((out[item.currency] || 0) + item.acv, item.currency);
        return out;
    }, {});
    const group = (keyOf) => {
        const map = new Map();
        for (const lead of leads) {
            const name = keyOf(lead) || 'Not set';
            const row = map.get(name) || { name, leads: 0, won: 0, lost: 0 };
            row.leads += 1;
            if (lead.stage === 'Won') row.won += 1;
            if (lead.stage === 'Lost') row.lost += 1;
            map.set(name, row);
        }
        return [...map.values()].sort((a, b) => b.leads - a.leads);
    };

    const now = new Date();
    const open = leads.filter((l) => openStages().includes(l.stage));
    const won = leads.filter((l) => l.stage === 'Won').length;
    const closed = won + leads.filter((l) => l.stage === 'Lost').length;

    res.json({
        success: true,
        data: {
            total: leads.length,
            open: open.length,
            won,
            conversionRate: closed ? Math.round((won / closed) * 1000) / 10 : 0,
            overdue: open.filter((l) => l.nextFollowupAt && l.nextFollowupAt < now).length,
            pipelineAcv: byCurrency(open),
            wonAcv: byCurrency(deals),
            dealCount: deals.length,
            byStage: Object.fromEntries(C.STAGES.map((s) => [s, leads.filter((l) => l.stage === s).length])),
            byOwner: group((l) => l.owner?.name),
            bySource: group((l) => l.source),
            byStatus: group((l) => l.leadStatus),
            byCountry: group((l) => l.country),
        },
    });
};

module.exports = {
    getMeta, listLeads, exportLeads, getPipeline, createLead, importLeads, getLead, updateLead,
    deleteLead, assignLeads, leadFromEnquiry, addActivity, createDeal, listDeals, updateDeal, getSummary,
};
