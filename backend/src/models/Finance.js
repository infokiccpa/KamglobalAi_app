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
    // Ready-made lines and the accounts customers can be asked to pay into.
    city: text(60),
    pincode: text(10),
    // Lists each branch keeps for itself. Empty means the built-in choices. The TDS rate is a reminder, never applied by itself.
    expenseCategories: [{ _id: false, name: { type: String, required: true, trim: true, maxlength: 60 } }],
    paymentMethods: [{ _id: false, name: { type: String, required: true, trim: true, maxlength: 40 } }],
    tdsSections: [{ _id: false, code: { type: String, required: true, trim: true, maxlength: 20 }, label: text(100), rate: { type: Number, min: 0, max: 100, default: 0 }, threshold: { type: Number, min: 0, default: 0 } }],
    services: [{ _id: false, name: { type: String, required: true, trim: true, maxlength: 200 }, hsn: text(10), rate: { type: Number, min: 0, default: 0 }, taxRate: { type: Number, min: 0, max: 100, default: 0 } }],
    bankAccounts: [{ _id: false, label: { type: String, required: true, trim: true, maxlength: 60 }, details: { type: String, required: true, trim: true, maxlength: 600 } }],
    // In the branch currency; 0 means no limit. Claims above the first need Finance, documents above the second a Super Admin.
    managerClaimLimit: { type: Number, min: 0, default: 0 },
    issueLimit: { type: Number, min: 0, default: 0 },
    // Vendor bills above this (branch currency, 0 = none) wait for approval before they can be paid.
    billApprovalAbove: { type: Number, min: 0, default: 0 },
    // Work out realised exchange gain or loss on foreign payments.
    fxGainLoss: { type: Boolean, default: false },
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
    city: text(60),
    pincode: text(10),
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
    status: { type: String, enum: ['draft', 'issued', 'accepted', 'rejected', 'cancelled', 'superseded'], default: 'draft' },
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
    // Which of the company's bank accounts to print; empty uses the standard bank details.
    bankAccount: text(60),
    // Units of the branch currency for one unit of this document's currency.
    exchangeRate: { type: Number, min: 0 },
    // A newer version of a quotation: the one it replaces, and its version number (2, 3, ...).
    revisionOf: { type: ObjectId, ref: 'FinDocument' },
    revision: Number,
    // A project or cost centre, for profit per project.
    project: text(80),
    // The CRM contract this bills against, for the customer's lead.
    contract: { type: ObjectId, ref: 'CrmContract' },
    // Set on drafts made by a repeating invoice.
    recurring: { type: ObjectId, ref: 'Recurring' },
    emailedAt: Date,
    // What the government e-invoice portal returned.
    einvoice: { irn: String, ackNo: String, ackDate: String, qr: String },
    remindedAt: Date,
    // An unpaid balance brought over from before; not a sale of this system.
    opening: Boolean,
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
    exchangeRate: { type: Number, min: 0 },
    note: text(500),
    storedName: String,
    originalName: String,
    status: { type: String, enum: ['open', 'cancelled'], default: 'open' },
    // On a debit note: the bill it reduces. Its amounts are negative.
    debitFor: { type: ObjectId, ref: 'Bill', default: null },
    approval: { type: String, enum: ['approved', 'pending', 'rejected'], default: 'approved' },
    approvedBy: user,
    project: text(80),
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
    // The tax section the deduction was made under, as told by your CA.
    tdsSection: text(20),
    method: text(40),
    reference: text(100),
    document: { type: ObjectId, ref: 'FinDocument' },
    bill: { type: ObjectId, ref: 'Bill' },
    claim: { type: ObjectId, ref: 'ExpenseClaim' },
    // Set on an advance: money with no invoice or bill yet. `used` is how much has since been set off.
    party: { type: ObjectId, ref: 'Party' },
    used: amount,
    voided: { type: Boolean, default: false },
    createdBy: user,
}, { timestamps: true });

const advanceUseSchema = new mongoose.Schema({
    advance: { type: ObjectId, ref: 'Payment', required: true, index: true },
    branch, date: day, currency: String, amount,
    document: { type: ObjectId, ref: 'FinDocument' },
    bill: { type: ObjectId, ref: 'Bill' },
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

// What one unit of a foreign currency was worth in a branch currency from a given day.
const rateSchema = new mongoose.Schema({
    from: { type: String, required: true },
    to: { type: String, required: true },
    date: day,
    rate: { type: Number, required: true, min: 0.000001, max: 1000000 },
}, { timestamps: true });
rateSchema.index({ from: 1, to: 1, date: 1 }, { unique: true });

// A line of a bank statement; money out is negative.
const bankSchema = new mongoose.Schema({
    branch, date: day, description: text(300), amount: { type: Number, required: true }, currency: { type: String, required: true },
    key: { type: String, required: true },
    payment: { type: ObjectId, ref: 'Payment', default: null },
    // Why a line with no recorded payment is fine, such as bank charges.
    note: text(200),
}, { timestamps: true });
bankSchema.index({ branch: 1, key: 1 }, { unique: true });

const budgetSchema = new mongoose.Schema({
    branch, category: { type: String, required: true, trim: true, maxlength: 60 }, department: text(80),
    from: day, to: day, amount: { type: Number, min: 0, required: true }, currency: String,
}, { timestamps: true });

const journalSchema = new mongoose.Schema({
    branch, date: day, memo: { type: String, required: true, trim: true, maxlength: 200 },
    lines: [{ _id: false, account: String, type: { type: String }, debit: Number, credit: Number }],
    createdBy: user,
}, { timestamps: true });

// Tax deducted from vendors and paid in to the government.
const tdsDepositSchema = new mongoose.Schema({
    branch, date: day, amount: { type: Number, required: true, min: 1 }, section: text(20), period: { type: String, match: /^(\d{4}-(0[1-9]|1[0-2]))?$/, default: '' },
    challan: text(60), bsr: text(20), note: text(200), createdBy: user,
}, { timestamps: true });

// Cost in the smallest unit. `costBooked`: opening = the system posts the cost against opening balances; booked = a bill or journal already debited Fixed assets; none = no cost posting.
const assetSchema = new mongoose.Schema({
    branch, tag: { type: String, required: [true, 'Give it a tag'], trim: true, maxlength: 40 }, name: { type: String, required: [true, 'Say what it is'], trim: true, maxlength: 200 },
    category: text(60), purchaseDate: day, cost: { type: Number, required: [true, 'Enter the cost'], min: 1 }, salvage: { type: Number, min: 0, default: 0 },
    lifeYears: { type: Number, required: true, min: 1, max: 60 }, method: { type: String, enum: ['straight', 'wdv'], default: 'straight' }, wdvRate: { type: Number, min: 0, max: 100, default: 0 },
    costBooked: { type: String, enum: ['opening', 'booked', 'none'], default: 'none' },
    status: { type: String, enum: ['active', 'disposed'], default: 'active' }, disposedOn: optionalDay, proceeds: { type: Number, min: 0, default: 0 }, note: text(300),
}, { timestamps: true });
assetSchema.index({ branch: 1, tag: 1 }, { unique: true });

// Words in a bank line's description that set its note when a statement is imported.
const bankRuleSchema = new mongoose.Schema({
    branch, contains: { type: String, required: [true, 'Enter the words to look for'], trim: true, lowercase: true, maxlength: 60 }, note: { type: String, required: [true, 'Enter the note'], trim: true, maxlength: 200 },
}, { timestamps: true });

module.exports = {
    TdsDeposit: mongoose.model('TdsDeposit', tdsDepositSchema, 'fin_tds_deposits'),
    FixedAsset: mongoose.model('FixedAsset', assetSchema, 'fin_assets'),
    BankRule: mongoose.model('BankRule', bankRuleSchema, 'fin_bank_rules'),
    AdvanceUse: mongoose.model('AdvanceUse', advanceUseSchema, 'fin_advance_uses'),
    BankLine: mongoose.model('BankLine', bankSchema, 'fin_bank_lines'),
    Budget: mongoose.model('Budget', budgetSchema, 'fin_budgets'),
    Journal: mongoose.model('Journal', journalSchema, 'fin_journals'),
    ExchangeRate: mongoose.model('ExchangeRate', rateSchema, 'fin_rates'),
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
