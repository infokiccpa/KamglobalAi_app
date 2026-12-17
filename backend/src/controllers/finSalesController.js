// Company details, customers and vendors, quotations, invoices, credit notes and money received.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const CrmLead = require('../models/CrmLead');
const CrmContract = require('../models/CrmContract');
const { TAX_TYPES, Company, Party, FinDocument, Bill, Payment, ExchangeRate } = require('../models/Finance');
const { audit, diff } = require('../services/audit');
const { escapeRegex } = require('../utils/http');
const { allBranches, isDay, addDays, clock } = require('../services/hr');
const fin = require('../services/finance');
const { inWords } = require('../services/words');
const { planFor } = require('../services/recurring');
const { documentIssued, paymentReceipt } = require('../services/customerMail');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);

const DOC_MONEY = ['subtotal', 'cgst', 'sgst', 'igst', 'taxTotal', 'total', 'paid', 'credited'];
const presentDoc = (doc) => {
    const out = doc.toObject();
    delete out.__v;
    Object.assign(out, fin.major(out, out.currency, DOC_MONEY));
    out.outstanding = out.kind === 'invoice' && out.status === 'issued' ? fin.fromMinor(doc.total - doc.paid - doc.credited, doc.currency) : 0;
    out.lines = out.lines.map((l) => ({ ...l, ...fin.major(l, out.currency, ['rate', 'amount', 'tax']) }));
    return out;
};
const presentPayment = (p) => ({ ...p.toObject(), ...fin.major(p, p.currency, ['amount', 'tds']) });
const label = (doc) => ({ id: doc._id, label: `${doc.number || `Draft ${doc.kind.replace('_', ' ')}`}: ${doc.currency} ${fin.fromMinor(doc.total, doc.currency)}` });

// @route   GET /api/admin/fin/meta
const getMeta = async (req, res) => {
    const all = await allBranches();
    const branches = req.finScope === 'all' ? all : all.filter((b) => String(b._id) === String(req.user.branch));
    const companies = await Promise.all(branches.map(fin.companyFor));
    res.json({ success: true, data: { branches, companies, taxTypes: TAX_TYPES, currencies: ['INR', 'KWD', 'USD', 'EUR', 'GBP', 'AED', 'SAR'] } });
};

const COMPANY_FIELDS = ['legalName', 'address', 'state', 'taxId', 'email', 'phone', 'bankDetails', 'prefix', 'fiscalStartMonth',
    'dueDays', 'city', 'pincode', 'taxRates', 'exportNote', 'terms', 'lockedThrough', 'services', 'bankAccounts', 'managerClaimLimit', 'issueLimit', 'billApprovalAbove', 'fxGainLoss', 'expenseCategories', 'paymentMethods', 'tdsSections'];

// @route   PUT /api/admin/fin/company/:branch
const saveCompany = async (req, res) => {
    const branch = await fin.findBranch(req, req.params.branch);
    if (!branch) return fail(res, 404, 'Branch not found');
    const company = await fin.companyFor(branch);
    const before = company.toObject();
    COMPANY_FIELDS.forEach((key) => { if (req.body?.[key] !== undefined) company[key] = req.body[key]; });
    if (company.lockedThrough && !isDay(company.lockedThrough)) return fail(res, 400, 'Check the closing date');
    if (!/^[A-Za-z0-9]{1,6}$/.test(company.prefix)) return fail(res, 400, 'The number prefix is 1 to 6 letters or digits');
    if (company.taxRates.some((r) => !(r >= 0 && r <= 100))) return fail(res, 400, 'Tax rates are percentages from 0 to 100');
    // Two branches sharing a prefix would print the same numbers.
    if (await Company.exists({ prefix: company.prefix, _id: { $ne: company._id } })) return fail(res, 409, 'Another branch already uses this prefix');
    await company.save();
    await audit(req, 'update', 'company', { id: company._id, label: branch.name }, diff(before, company.toObject(), COMPANY_FIELDS));
    res.json({ success: true, data: company });
};

// ---- Customers and vendors ----
const PARTY_FIELDS = ['name', 'email', 'phone', 'address', 'city', 'pincode', 'state', 'country', 'taxId'];

// @route   GET /api/admin/fin/parties?kind=&q=
const listParties = async (req, res) => {
    const filter = { kind: req.query.kind === 'vendor' ? 'vendor' : 'customer' };
    if (req.query.q) filter.name = new RegExp(escapeRegex(String(req.query.q)), 'i');
    res.json({ success: true, data: await Party.find(filter).sort({ name: 1 }).limit(1000) });
};

// @route   POST /api/admin/fin/parties  and  PATCH /api/admin/fin/parties/:id
const saveParty = async (req, res) => {
    let party = new Party({ kind: req.body?.kind });
    if (req.params.id) {
        party = oid(req.params.id) ? await Party.findById(req.params.id) : null;
        if (!party) return fail(res, 404, 'Not found');
    }
    const before = party.toObject();
    PARTY_FIELDS.forEach((key) => { if (req.body?.[key] !== undefined) party[key] = req.body[key]; });
    await party.validate();
    const twin = await Party.findOne({ kind: party.kind, name: new RegExp(`^${escapeRegex(party.name)}$`, 'i'), _id: { $ne: party._id } });
    if (twin) return fail(res, 409, `A ${party.kind} with this name already exists`);
    await party.save();
    await audit(req, req.params.id ? 'update' : 'create', party.kind, { id: party._id, label: party.name },
        diff(req.params.id ? before : {}, party.toObject(), PARTY_FIELDS));
    res.status(req.params.id ? 200 : 201).json({ success: true, data: party });
};

// Companies whose deal is won and are not customers yet, so sales data is not typed twice.
// @route   GET /api/admin/fin/won-leads
const wonLeads = async (_req, res) => {
    const linked = await Party.find({ lead: { $ne: null } }).distinct('lead');
    const leads = await CrmLead.find({ stage: 'Won', deletedAt: null, _id: { $nin: linked } }).select('companyName').sort({ updatedAt: -1 }).limit(100);
    res.json({ success: true, data: leads });
};

// @route   GET /api/admin/fin/contracts?customer=
const customerContracts = async (req, res) => {
    const customer = oid(req.query.customer) ? await Party.findOne({ _id: req.query.customer, kind: 'customer' }).select('lead').lean() : null;
    const data = customer?.lead ? await CrmContract.find({ lead: customer.lead }).sort({ status: 1, endDate: -1 }).select('title status currency value endDate').lean() : [];
    res.json({ success: true, data });
};

// @route   POST /api/admin/fin/parties/from-lead/:id
const customerFromLead = async (req, res) => {
    const lead = oid(req.params.id) ? await CrmLead.findOne({ _id: req.params.id, stage: 'Won', deletedAt: null }) : null;
    if (!lead) return fail(res, 404, 'Lead not found');
    const existing = await Party.findOne({ kind: 'customer', $or: [{ lead: lead._id }, { name: new RegExp(`^${escapeRegex(lead.companyName)}$`, 'i') }] });
    if (existing) {
        if (!existing.lead) await Party.updateOne({ _id: existing._id }, { lead: lead._id });
        return res.json({ success: true, data: existing });
    }
    const party = await Party.create({ kind: 'customer', name: lead.companyName, email: lead.email, phone: lead.phone, lead: lead._id });
    await audit(req, 'create', 'customer', { id: party._id, label: party.name });
    res.status(201).json({ success: true, data: party });
};

// ---- Documents ----
const findDoc = (req, id) => (oid(id) ? FinDocument.findOne(fin.branchFilter(req, { _id: id })) : null);

// @route   GET /api/admin/fin/documents?kind=&status=&branch=
const listDocuments = async (req, res) => {
    const filter = {};
    if (req.query.kind) filter.kind = String(req.query.kind);
    if (req.query.status) filter.status = String(req.query.status);
    if (oid(req.query.branch)) filter.branch = new mongoose.Types.ObjectId(String(req.query.branch));
    const data = await FinDocument.find(fin.branchFilter(req, filter)).sort({ date: -1, createdAt: -1 }).limit(1000).populate('customer', 'name');
    res.json({ success: true, data: data.map(presentDoc) });
};

// Fills a draft from the request. Returns an error message when it is not acceptable.
const applyDraft = async (req, doc, body) => {
    const branch = await fin.findBranch(req, body.branch ?? doc.branch);
    if (!branch) return 'Choose a branch';
    const customer = oid(body.customer ?? doc.customer) ? await Party.findOne({ _id: body.customer ?? doc.customer, kind: 'customer' }) : null;
    if (!customer) return 'Choose a customer';
    const company = await fin.companyFor(branch);

    const date = body.date ?? doc.date;
    if (!isDay(date)) return 'Choose the date';
    const dueDate = body.dueDate ?? doc.dueDate;
    if (dueDate && (!isDay(dueDate) || dueDate < date)) return 'The due date cannot be before the document date';
    const currency = String(body.currency ?? doc.currency ?? branch.currency).toUpperCase();
    if (!fin.isCurrency(currency)) return 'Choose a currency';
    // Picked automatically for a new document, or again when the customer changes.
    const sameCustomer = String(doc.customer || '') === String(customer._id);
    const taxType = body.taxType || (sameCustomer && doc.taxType) || fin.defaultTaxType(company, branch, customer);
    if (!TAX_TYPES.includes(taxType)) return 'Choose the tax type';

    // Stored amounts are in the old currency's units, so changing currency needs the lines sent again.
    const lines = body.lines ?? (doc.currency ? presentDoc(doc).lines : []);
    const totals = fin.computeTotals(lines, currency, taxType);
    if (totals.error) return totals.error;

    doc.set({
        branch: branch._id, customer: customer._id, date, currency, taxType,
        dueDate: dueDate || (doc.kind === 'invoice' ? addDays(date, company.dueDays) : ''),
        ...totals,
    });
    if (body.contract !== undefined) {
        if (!body.contract) doc.contract = undefined;
        else {
            const contract = oid(body.contract) && customer.lead ? await CrmContract.findOne({ _id: body.contract, lead: customer.lead }) : null;
            if (!contract) return 'That contract does not belong to this customer';
            doc.contract = contract._id;
        }
    }
    ['notes', 'terms', 'bankAccount', 'project'].forEach((key) => { if (body[key] !== undefined) doc[key] = body[key]; });
    if (body.exchangeRate !== undefined) doc.exchangeRate = Number(body.exchangeRate) > 0 ? Number(body.exchangeRate) : undefined;
    if (doc.isNew && body.terms === undefined) doc.terms = company.terms;
    return null;
};

// @route   POST /api/admin/fin/documents
const createDocument = async (req, res) => {
    const kind = req.body?.kind === 'quote' ? 'quote' : 'invoice';
    const doc = new FinDocument({ kind, createdBy: req.user._id });
    const problem = await applyDraft(req, doc, req.body || {});
    if (problem) return fail(res, 400, problem);
    await doc.save();
    await audit(req, 'create', kind.replace('_', ' '), label(doc));
    res.status(201).json({ success: true, data: presentDoc(doc) });
};

const sellerFor = (company, doc) => {
    const seller = company.toObject();
    const account = seller.bankAccounts?.find((a) => a.label === doc.bankAccount);
    if (account) seller.bankDetails = account.details;
    return seller;
};

// @route   GET /api/admin/fin/documents/:id
const getDocument = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc) return fail(res, 404, 'Not found');
    const branch = await Branch.findById(doc.branch);
    const [payments, related, source, company, customer] = await Promise.all([
        Payment.find({ document: doc._id }).sort({ date: 1, createdAt: 1 }),
        FinDocument.find({ source: doc._id }).select('kind number status total currency'),
        doc.source ? FinDocument.findById(doc.source).select('kind number') : null,
        fin.companyFor(branch),
        Party.findById(doc.customer),
    ]);
    res.json({
        success: true,
        data: {
            ...presentDoc(doc),
            // A draft shows today's details; an issued document keeps what was printed.
            seller: doc.seller || sellerFor(company, doc),
            buyer: doc.buyer || customer,
            country: branch.country,
            baseCurrency: branch.currency,
            baseTotal: fin.inBase(doc.total, doc.currency, branch.currency, doc.exchangeRate || await fin.rateOn(doc.currency, branch.currency, doc.date)),
            rate: doc.exchangeRate || await fin.rateOn(doc.currency, branch.currency, doc.date),
            inWords: inWords(doc.total, doc.currency),
            repeats: Boolean(await planFor(doc)),
            customerEmail: customer?.email || '',
            source,
            payments: payments.map(presentPayment),
            related: related.map((r) => ({ ...r.toObject(), total: fin.fromMinor(r.total, r.currency) })),
        },
    });
};

// @route   PATCH /api/admin/fin/documents/:id   (drafts only)
const updateDocument = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc) return fail(res, 404, 'Not found');
    if (doc.status !== 'draft') return fail(res, 400, 'An issued document cannot be changed. Cancel it or raise a credit note.');
    const body = { ...req.body };
    // A credit note stays with its invoice's branch, customer, currency and tax treatment.
    if (doc.kind === 'credit_note') ['branch', 'customer', 'currency', 'taxType'].forEach((k) => delete body[k]);
    const problem = await applyDraft(req, doc, body);
    if (problem) return fail(res, 400, problem);
    await doc.save();
    await audit(req, 'update', doc.kind.replace('_', ' '), label(doc));
    res.json({ success: true, data: presentDoc(doc) });
};

// @route   DELETE /api/admin/fin/documents/:id   (drafts only)
const deleteDocument = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc) return fail(res, 404, 'Not found');
    if (doc.status !== 'draft') return fail(res, 400, 'Only a draft can be deleted');
    await doc.deleteOne();
    await audit(req, 'delete', doc.kind.replace('_', ' '), label(doc));
    res.json({ success: true });
};

// @route   POST /api/admin/fin/documents/:id/issue
const issueDocument = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc) return fail(res, 404, 'Not found');
    if (doc.status !== 'draft') return fail(res, 400, 'This document is already issued');
    // A second person checks each document; Super Admin may issue their own.
    if (req.user.role !== 'super_admin' && String(doc.createdBy) === String(req.user._id)) return fail(res, 403, 'Someone else has to issue a document you prepared');
    const branch = await Branch.findById(doc.branch);
    const company = await fin.companyFor(branch);
    if (!company.legalName) return fail(res, 400, `Fill in the company details of ${branch.name} under Finance settings first`);
    if (!doc.total) return fail(res, 400, 'The total is zero');
    const locked = fin.lockError(company, doc.date);
    if (locked) return fail(res, 400, locked);
    if (doc.kind !== 'quote') {
        const later = await FinDocument.findOne({ branch: doc.branch, kind: doc.kind, number: { $type: 'string' }, date: { $gt: doc.date } }).sort({ date: -1 });
        if (later) return fail(res, 400, `Numbers follow the dates: ${later.number} is already dated ${later.date}`);
    }

    const rate = doc.exchangeRate || await fin.rateOn(doc.currency, branch.currency, doc.date);
    if (company.issueLimit && req.user.role !== 'super_admin') {
        const value = fin.inBase(doc.total, doc.currency, branch.currency, rate);
        if (value === null) return fail(res, 400, `Enter an exchange rate for ${doc.currency} under Finance settings first`);
        if (value > company.issueLimit) return fail(res, 403, `Above ${branch.currency} ${company.issueLimit} only a Super Admin can issue`);
    }

    // Claim the draft first, so two people pressing Issue cannot use up two numbers.
    const claimed = await FinDocument.findOneAndUpdate({ _id: doc._id, status: 'draft' }, { status: 'issued', issuedBy: req.user._id }, { new: true });
    if (!claimed) return fail(res, 409, 'Someone else just issued this document');
    if (claimed.kind === 'credit_note') {
        // The credit may not exceed what is still unpaid.
        const invoice = await FinDocument.findOneAndUpdate(
            { _id: claimed.source, status: 'issued', $expr: { $lte: [{ $add: ['$paid', '$credited', claimed.total] }, '$total'] } },
            { $inc: { credited: claimed.total } }
        );
        if (!invoice) {
            await FinDocument.updateOne({ _id: claimed._id }, { status: 'draft', $unset: { issuedBy: 1 } });
            return fail(res, 400, 'The credit is larger than what is still unpaid on the invoice');
        }
    }
    if (claimed.revisionOf) {
        // A new version keeps the quotation's number and retires the earlier one.
        const earlier = await FinDocument.findOneAndUpdate({ _id: claimed.revisionOf, status: { $in: ['issued', 'rejected'] } }, { status: 'superseded' });
        if (!earlier) {
            await FinDocument.updateOne({ _id: claimed._id }, { status: 'draft', $unset: { issuedBy: 1 } });
            return fail(res, 400, 'The earlier version has since been accepted or cancelled');
        }
        claimed.number = `${earlier.number.replace(/-R\d+$/, '')}-R${claimed.revision}`;
    } else {
        claimed.number = await fin.nextNumber(company, claimed.kind, claimed.date);
    }
    claimed.seller = sellerFor(company, claimed);
    // Kept as it was on the day of issue.
    if (rate) claimed.exchangeRate = rate;
    claimed.buyer = (await Party.findById(claimed.customer))?.toObject();
    await claimed.save();
    await audit(req, 'issue', claimed.kind.replace('_', ' '), label(claimed));
    documentIssued(claimed);
    res.json({ success: true, data: presentDoc(claimed) });
};

// @route   POST /api/admin/fin/documents/:id/cancel   (the number stays used)
const cancelDocument = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    if (!doc) return fail(res, 404, 'Not found');
    const locked = fin.lockError(await fin.companyFor(await Branch.findById(doc.branch)), doc.date);
    if (locked) return fail(res, 400, locked);
    const updated = await FinDocument.findOneAndUpdate(
        { _id: doc._id, status: { $in: ['issued', 'accepted'] }, paid: 0, credited: 0 }, { status: 'cancelled' }, { new: true }
    );
    if (!updated) return fail(res, 400, 'Only an issued document with no payment or credit note can be cancelled');
    if (updated.kind === 'credit_note') await FinDocument.updateOne({ _id: updated.source }, { $inc: { credited: -updated.total } });
    await audit(req, 'cancel', updated.kind.replace('_', ' '), label(updated));
    res.json({ success: true, data: presentDoc(updated) });
};

// @route   POST /api/admin/fin/documents/:id/answer   { status: accepted | rejected }
const answerQuote = async (req, res) => {
    const doc = await findDoc(req, req.params.id);
    const { status } = req.body || {};
    if (!doc || doc.kind !== 'quote') return fail(res, 404, 'Not found');
    if (doc.status !== 'issued' || !['accepted', 'rejected'].includes(status)) return fail(res, 400, 'Only a sent quotation can be answered');
    doc.status = status;
    await doc.save();
    await audit(req, status === 'accepted' ? 'accept' : 'reject', 'quote', label(doc));
    res.json({ success: true, data: presentDoc(doc) });
};

const draftFrom = async (req, source, kind) => {
    const company = await fin.companyFor(await Branch.findById(source.branch));
    const today = clock((await Branch.findById(source.branch)).timezone).day;
    const copy = source.toObject();
    return FinDocument.create({
        kind,
        source: source._id,
        createdBy: req.user._id,
        date: today,
        dueDate: kind === 'invoice' ? addDays(today, company.dueDays) : '',
        ...Object.fromEntries(['branch', 'customer', 'currency', 'taxType', 'lines', 'subtotal', 'cgst', 'sgst', 'igst', 'taxTotal', 'total', 'notes', 'terms'].map((k) => [k, copy[k]])),
    });
};

// @route   POST /api/admin/fin/documents/:id/convert   (quotation -> draft invoice)
const convertQuote = async (req, res) => {
    const quote = await findDoc(req, req.params.id);
    if (!quote || quote.kind !== 'quote') return fail(res, 404, 'Not found');
    if (!['issued', 'accepted'].includes(quote.status)) return fail(res, 400, 'Send the quotation first');
    if (await FinDocument.exists({ source: quote._id, status: { $ne: 'cancelled' } })) return fail(res, 409, 'This quotation already has an invoice');
    const invoice = await draftFrom(req, quote, 'invoice');
    quote.status = 'accepted';
    await quote.save();
    await audit(req, 'create', 'invoice', label(invoice));
    res.status(201).json({ success: true, data: presentDoc(invoice) });
};

// @route   POST /api/admin/fin/documents/:id/revise   (quotation -> draft of its next version)
const reviseQuote = async (req, res) => {
    const quote = await findDoc(req, req.params.id);
    if (!quote || quote.kind !== 'quote') return fail(res, 404, 'Not found');
    if (!['issued', 'rejected'].includes(quote.status)) return fail(res, 400, 'Only a sent or rejected quotation can be revised');
    if (await FinDocument.exists({ revisionOf: quote._id, status: { $ne: 'cancelled' } })) return fail(res, 409, 'A newer version is already being prepared');
    const next = await draftFrom(req, quote, 'quote');
    next.set({ source: undefined, revisionOf: quote._id, revision: (quote.revision || 1) + 1 });
    await next.save();
    await audit(req, 'revise', 'quote', label(quote));
    res.status(201).json({ success: true, data: presentDoc(next) });
};

// @route   POST /api/admin/fin/documents/:id/credit-note
const creditNote = async (req, res) => {
    const invoice = await findDoc(req, req.params.id);
    if (!invoice || invoice.kind !== 'invoice') return fail(res, 404, 'Not found');
    if (invoice.status !== 'issued' || invoice.total - invoice.paid - invoice.credited <= 0) return fail(res, 400, 'Nothing is left to credit on this invoice');
    const note = await draftFrom(req, invoice, 'credit_note');
    await audit(req, 'create', 'credit note', label(note));
    res.status(201).json({ success: true, data: presentDoc(note) });
};

// ---- Money received and paid ----
// Shared by invoices and vendor bills: records the payment only if it fits in what is still owed.
const listRates = async (_req, res) => res.json({ success: true, data: await ExchangeRate.find().sort({ date: -1, from: 1 }).limit(200) });

// @route   POST /api/admin/fin/rates   { from, to, date, rate }
const saveRate = async (req, res) => {
    const { date, rate } = req.body || {};
    const [from, to] = [req.body?.from, req.body?.to].map((c) => String(c || '').toUpperCase());
    if (!fin.isCurrency(from) || !fin.isCurrency(to) || from === to) return fail(res, 400, 'Choose two different currencies');
    if (!isDay(date) || !(Number(rate) > 0 && Number(rate) <= 1000000)) return fail(res, 400, 'Enter the date and the rate');
    await ExchangeRate.updateOne({ from, to, date }, { rate: Number(rate) }, { upsert: true });
    await audit(req, 'update', 'exchange rate', { label: `1 ${from} = ${rate} ${to} from ${date}` });
    return res.status(201).json({ success: true });
};

// Shared by invoices and vendor bills: records the payment only if it fits in what is still owed.
const settle = async (req, res, { target, Model, filter, direction, link, what }) => {
    const { date, method = '', reference = '' } = req.body || {};
    const amount = fin.toMinor(req.body?.amount, target.currency);
    const tds = req.body?.tds ? fin.toMinor(req.body.tds, target.currency) : 0;
    if (!isDay(date)) return fail(res, 400, 'Choose the payment date');
    if (Number.isNaN(amount) || Number.isNaN(tds) || amount + tds <= 0) return fail(res, 400, 'Enter the amount');
    const locked = fin.lockError(await fin.companyFor(await Branch.findById(target.branch)), date);
    if (locked) return fail(res, 400, locked);
    const credited = Model === FinDocument ? '$credited' : 0;
    const updated = await Model.findOneAndUpdate(
        { _id: target._id, ...filter, $expr: { $lte: [{ $add: ['$paid', credited, amount + tds] }, '$total'] } },
        { $inc: { paid: amount + tds } }
    );
    if (!updated) return fail(res, 400, 'This is more than what is still owed');
    const payment = await Payment.create({
        direction, branch: target.branch, date, currency: target.currency, amount, tds, tdsSection: tds ? String(req.body?.tdsSection || '').slice(0, 20) : '', method, reference, [link]: target._id, createdBy: req.user._id,
    });
    await audit(req, 'record', 'payment', { id: payment._id, label: `${what}: ${target.currency} ${fin.fromMinor(amount, target.currency)}` });
    if (direction === 'in') paymentReceipt(target._id, payment);
    return res.status(201).json({ success: true, data: presentPayment(payment) });
};

// @route   POST /api/admin/fin/documents/:id/payments
const receivePayment = async (req, res) => {
    const invoice = await findDoc(req, req.params.id);
    if (!invoice || invoice.kind !== 'invoice') return fail(res, 404, 'Not found');
    return settle(req, res, { target: invoice, Model: FinDocument, filter: { status: 'issued' }, direction: 'in', link: 'document', what: invoice.number });
};

// @route   POST /api/admin/fin/payments/:id/void
const voidPayment = async (req, res) => {
    const payment = oid(req.params.id) ? await Payment.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!payment || payment.claim) return fail(res, 404, 'Payment not found');
    const locked = fin.lockError(await fin.companyFor(await Branch.findById(payment.branch)), payment.date);
    if (locked) return fail(res, 400, locked);
    // An advance that has been set off stays until the set-off is removed.
    const updated = await Payment.findOneAndUpdate({ _id: payment._id, voided: false, $or: [{ used: { $exists: false } }, { used: 0 }] }, { voided: true });
    if (!updated) return fail(res, 400, payment.voided ? 'This payment is already voided' : 'Remove the set-offs of this advance first');
    const Model = payment.document ? FinDocument : Bill;
    if (payment.document || payment.bill) await Model.updateOne({ _id: payment.document || payment.bill }, { $inc: { paid: -(payment.amount + payment.tds) } });
    await audit(req, 'void', 'payment', { id: payment._id, label: `${payment.currency} ${fin.fromMinor(payment.amount, payment.currency)} of ${payment.date}` });
    res.json({ success: true });
};

module.exports = {
    getMeta, saveCompany, listParties, saveParty, wonLeads, customerFromLead, listDocuments, createDocument, getDocument,
    updateDocument, deleteDocument, issueDocument, cancelDocument, answerQuote, convertQuote, reviseQuote, creditNote, receivePayment,
    voidPayment, settle, presentPayment, listRates, saveRate, customerContracts,
};
