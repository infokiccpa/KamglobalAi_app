// Money, tax, numbering and period rules shared by the finance controllers.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const CrmCounter = require('../models/CrmCounter');
const { Company, ExchangeRate } = require('../models/Finance');

const CURRENCIES = Intl.supportedValuesOf('currency');
const isCurrency = (code) => CURRENCIES.includes(code);
const factor = (currency) => 10 ** new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;

// "1,250.5" -> smallest units; NaN when it is not a non-negative number.
const toMinor = (value, currency) => {
    const n = Number(String(value ?? '').replace(/,/g, '') || NaN);
    return Number.isFinite(n) && n >= 0 && n < 1e12 ? Math.round(n * factor(currency)) : NaN;
};
const fromMinor = (value, currency) => (value || 0) / factor(currency);
const major = (row, currency, keys) => Object.fromEntries(keys.map((k) => [k, fromMinor(row[k], currency)]));

// Works out every line and the totals. Returns an error message instead when something is wrong.
const computeTotals = (input, currency, taxType) => {
    if (!Array.isArray(input) || !input.length) return { error: 'Add at least one line' };
    if (input.length > 100) return { error: 'A document can have at most 100 lines' };
    const totals = { subtotal: 0, cgst: 0, sgst: 0, igst: 0, taxTotal: 0, total: 0 };
    const lines = [];
    for (const raw of input) {
        const qty = Number(raw?.qty);
        const rate = toMinor(raw?.rate, currency);
        const taxRate = ['none', 'export'].includes(taxType) ? 0 : Number(raw?.taxRate) || 0;
        if (!String(raw?.description || '').trim()) return { error: 'Describe each line' };
        if (!(qty > 0) || Number.isNaN(rate) || taxRate < 0 || taxRate > 100) return { error: 'Check the quantity, rate and tax of each line' };
        const amount = Math.round(qty * rate);
        // CGST and SGST are each half the rate, rounded on their own so they are always equal.
        const half = taxType === 'intra' ? Math.round((amount * taxRate) / 200) : 0;
        const tax = taxType === 'intra' ? half * 2 : Math.round((amount * taxRate) / 100);
        lines.push({ description: raw.description, hsn: raw.hsn, qty, rate, taxRate, amount, tax });
        totals.subtotal += amount;
        totals.cgst += half;
        totals.sgst += half;
        if (taxType === 'inter') totals.igst += tax;
        totals.taxTotal += tax;
    }
    totals.total = totals.subtotal + totals.taxTotal;
    if (!Number.isSafeInteger(totals.total)) return { error: 'The amount is too large' };
    return { lines, ...totals };
};

const defaultTaxType = (company, branch, customer) => {
    if (branch.country !== 'IN' || !company.taxId) return 'none';
    if (customer.country && customer.country !== 'IN') return 'export';
    return customer.state && company.state && customer.state.toLowerCase() === company.state.toLowerCase() ? 'intra' : 'inter';
};

// Seller details for a branch, created with sensible starting values the first time.
const companyFor = async (branch) => {
    const found = await Company.findOne({ branch: branch._id });
    if (found) return found;
    const india = branch.country === 'IN';
    return Company.findOneAndUpdate(
        { branch: branch._id },
        { $setOnInsert: { branch: branch._id, prefix: branch.code, fiscalStartMonth: india ? 4 : 1, taxRates: india ? [0, 5, 12, 18, 28] : [0] } },
        { new: true, upsert: true }
    );
};

const fiscalYear = (day, startMonth) => {
    const year = Number(day.slice(0, 4));
    if (startMonth === 1) return String(year);
    const first = Number(day.slice(5, 7)) >= startMonth ? year : year - 1;
    return `${String(first).slice(2)}-${String(first + 1).slice(2)}`;
};

// The first day of the financial year that contains the day.
const fyStart = (day, startMonth) => {
    const year = Number(day.slice(0, 4));
    const first = Number(day.slice(5, 7)) >= startMonth ? year : year - 1;
    return `${first}-${String(startMonth).padStart(2, '0')}-01`;
};

const SERIES = { quote: 'QT', invoice: '', credit_note: 'CN' };
// One unbroken series per branch, kind and financial year, such as IN/26-27/0001 or IN-CN/26-27/0001.
const nextNumber = async (company, kind, day) => {
    const fy = fiscalYear(day, company.fiscalStartMonth);
    const key = `fin:${company.branch}:${kind}:${fy}`;
    const counter = await CrmCounter.findByIdAndUpdate(key, { $inc: { value: 1 } }, { new: true, upsert: true });
    const head = [company.prefix, SERIES[kind]].filter(Boolean).join('-');
    return `${head}/${fy}/${String(counter.value).padStart(4, '0')}`;
};

const lockError = (company, day) => (company.lockedThrough && day <= company.lockedThrough
    ? `The books are closed up to ${company.lockedThrough}. Use a later date.`
    : null);

// The latest rate on or before the day; 1 when no conversion is needed, undefined when none is entered.
const rateOn = async (from, to, day) => {
    if (from === to) return 1;
    return (await ExchangeRate.findOne({ from, to, date: { $lte: day } }).sort({ date: -1 }))?.rate;
};
const inBase = (minor, currency, base, rate) => (rate ? Math.round(fromMinor(minor, currency) * rate * factor(base)) / factor(base) : null);

// ---- Visibility ----
// A branch-limited finance role reaches only its own branch (and nothing when no branch is set).
const branchFilter = (req, filter = {}) => (req.finScope === 'all'
    ? filter
    : { $and: [filter, { branch: req.user.branch || new mongoose.Types.ObjectId() }] });

const findBranch = async (req, id) => {
    if (!mongoose.isValidObjectId(id)) return null;
    if (req.finScope !== 'all' && String(id) !== String(req.user.branch)) return null;
    return Branch.findById(id);
};

module.exports = {
    isCurrency, fyStart, toMinor, fromMinor, major, computeTotals, defaultTaxType, companyFor, nextNumber, lockError, rateOn, inBase, branchFilter, findBranch,
};
