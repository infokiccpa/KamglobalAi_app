const mongoose = require('mongoose');

// All amounts are whole numbers of the currency's smallest unit (paise, fils), so sums never drift.
const { ObjectId, Mixed } = mongoose.Schema.Types;
const branch = { type: ObjectId, ref: 'Branch', required: [true, 'Choose a branch'], index: true };
const user = { type: ObjectId, ref: 'User' };
const day = { type: String, required: [true, 'Choose a date'], match: [/^\d{4}-\d{2}-\d{2}$/, 'Use a date'] };
const optionalDay = { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'Use a date'] };
const text = (maxlength = 200) => ({ type: String, trim: true, maxlength, default: '' });
const amount = { type: Number, default: 0 };

// The seller details of one branch, as printed on its invoices.
const companySchema = new mongoose.Schema({
    branch: { ...branch, unique: true },
    legalName: text(),
    address: text(600),
    state: text(60),
    taxId: text(30),
    email: text(),
    phone: text(40),
    bankDetails: text(600),
    prefix: text(6),
    fiscalStartMonth: { type: Number, min: 1, max: 12, default: 1 },
    dueDays: { type: Number, min: 0, max: 365, default: 15 },
    taxRates: { type: [Number], default: [0] },
    exportNote: text(400),
    terms: text(1000),
    // Nothing dated on or before this day can be added or changed.
    lockedThrough: optionalDay,
}, { timestamps: true });

const partySchema = new mongoose.Schema({
    kind: { type: String, enum: ['customer', 'vendor'], required: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 200 },
    email: text(),
    phone: text(40),
    address: text(600),
    state: text(60),
    country: { type: String, uppercase: true, trim: true, maxlength: 2, default: '' },
    taxId: text(30),
    lead: { type: ObjectId, ref: 'CrmLead' },
}, { timestamps: true });

const DOCUMENT_KINDS = ['quote', 'invoice', 'credit_note'];
const TAX_TYPES = ['none', 'simple', 'intra', 'inter', 'export'];

const lineSchema = new mongoose.Schema({
    description: { type: String, required: [true, 'Describe each line'], trim: true, maxlength: 500 },
    hsn: text(10),
    qty: { type: Number, required: true, min: 0.001, max: 1000000 },
    rate: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    amount,
    tax: amount,
}, { _id: false });

const documentSchema = new mongoose.Schema({
    kind: { type: String, enum: DOCUMENT_KINDS, required: true },
    branch,
    // Given when the document is issued, so a series never has gaps.
    number: String,
    status: { type: String, enum: ['draft', 'issued', 'accepted', 'rejected', 'cancelled'], default: 'draft' },
    date: day,
    dueDate: optionalDay,
    customer: { type: ObjectId, ref: 'Party', required: [true, 'Choose a customer'] },
    currency: { type: String, required: true },
    taxType: { type: String, enum: TAX_TYPES },
    lines: [lineSchema],
    subtotal: amount,
    cgst: amount,
    sgst: amount,
    igst: amount,
    taxTotal: amount,
    total: amount,
    paid: amount,
    credited: amount,
    notes: text(1000),
    terms: text(1000),
    // The invoice a credit note reduces, or the quotation an invoice came from.
    source: { type: ObjectId, ref: 'FinDocument' },
    // Seller and customer as they were on the day of issue.
    seller: Mixed,
    buyer: Mixed,
    createdBy: user,
    issuedBy: user,
    // Set on drafts made by a repeating invoice.
    recurring: { type: ObjectId, ref: 'Recurring' },
    emailedAt: Date,
    remindedAt: Date,
}, { timestamps: true });
documentSchema.index({ branch: 1, number: 1 }, { unique: true, partialFilterExpression: { number: { $type: 'string' } } });

const billSchema = new mongoose.Schema({
    branch,
    vendor: { type: ObjectId, ref: 'Party', required: [true, 'Choose a vendor'] },
    billNo: { type: String, required: [true, "Enter the vendor's bill number"], trim: true, maxlength: 60 },
    date: day,
    dueDate: optionalDay,
    category: text(60),
    currency: { type: String, required: true },
    amount,
    tax: amount,
    total: amount,
    paid: amount,
    note: text(500),
    storedName: String,
    originalName: String,
    status: { type: String, enum: ['open', 'cancelled'], default: 'open' },
    createdBy: user,
}, { timestamps: true });

const claimSchema = new mongoose.Schema({
    branch,
    employee: { type: ObjectId, ref: 'Employee', required: true, index: true },
    date: day,
    category: { type: String, required: [true, 'Choose a category'], trim: true, maxlength: 60 },
    description: { type: String, required: [true, 'Say what it was for'], trim: true, maxlength: 500 },
    currency: { type: String, required: true },
    amount,
    storedName: String,
    originalName: String,
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'paid', 'cancelled'], default: 'pending', index: true },
    decidedBy: user,
    decisionNote: text(300),
    paidOn: optionalDay,
}, { timestamps: true });

// Money received against an invoice, or paid against a vendor bill. Never deleted, only voided.
const paymentSchema = new mongoose.Schema({
    direction: { type: String, enum: ['in', 'out'], required: true },
    branch,
    date: day,
    currency: { type: String, required: true },
    amount,
    // Tax the customer deducted at source: settles the invoice without reaching the bank.
    tds: amount,
    method: text(40),
    reference: text(100),
    document: { type: ObjectId, ref: 'FinDocument' },
    bill: { type: ObjectId, ref: 'Bill' },
    claim: { type: ObjectId, ref: 'ExpenseClaim' },
    voided: { type: Boolean, default: false },
    createdBy: user,
}, { timestamps: true });

const recurringSchema = new mongoose.Schema({
    source: { type: ObjectId, ref: 'FinDocument', required: true },
    branch,
    every: { type: String, enum: ['month', 'quarter', 'year'], required: true },
    nextDate: day,
    // Day of the month it was set up for.
    anchor: { type: Number, min: 1, max: 31, required: true },
    active: { type: Boolean, default: true },
    createdBy: user,
}, { timestamps: true });

module.exports = {
    Recurring: mongoose.model('Recurring', recurringSchema, 'fin_recurring'),
    DOCUMENT_KINDS,
    TAX_TYPES,
    Company: mongoose.model('Company', companySchema, 'fin_companies'),
    Party: mongoose.model('Party', partySchema, 'fin_parties'),
    FinDocument: mongoose.model('FinDocument', documentSchema, 'fin_documents'),
    Bill: mongoose.model('Bill', billSchema, 'fin_bills'),
    ExpenseClaim: mongoose.model('ExpenseClaim', claimSchema, 'fin_claims'),
    Payment: mongoose.model('Payment', paymentSchema, 'fin_payments'),
};
