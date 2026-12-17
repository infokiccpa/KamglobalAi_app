// Repeating invoices. Each time one falls due a draft is made; a person still checks and issues it.
const Branch = require('../models/Branch');
const { FinDocument, Recurring } = require('../models/Finance');
const { addDays, clock } = require('./hr');
const fin = require('./finance');

const MONTHS = { month: 1, quarter: 3, year: 12 };
const COPIED = ['branch', 'customer', 'currency', 'taxType', 'lines', 'subtotal', 'cgst', 'sgst', 'igst', 'taxTotal', 'total', 'notes', 'terms', 'project', 'contract'];

// The next date, staying on the chosen day of the month (the last day when the month is shorter).
const advance = (day, every, anchor) => {
    const [year, month] = day.split('-').map(Number);
    const first = new Date(Date.UTC(year, month - 1 + MONTHS[every], 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    first.setUTCDate(Math.min(anchor, last));
    return first.toISOString().slice(0, 10);
};

const makeDraft = async (plan) => {
    const branch = await Branch.findById(plan.branch);
    const today = clock(branch.timezone).day;
    if (plan.nextDate > today) return false;
    const source = await FinDocument.findById(plan.source);
    if (!source || source.status === 'cancelled') {
        await Recurring.updateOne({ _id: plan._id }, { active: false });
        return false;
    }
    // Moving the date first means two runs at once cannot both make the draft.
    const claimed = await Recurring.findOneAndUpdate(
        { _id: plan._id, active: true, nextDate: plan.nextDate },
        { nextDate: advance(plan.nextDate, plan.every, plan.anchor) }
    );
    if (!claimed) return false;
    try {
        const company = await fin.companyFor(branch);
        const copy = source.toObject();
        await FinDocument.create({
            kind: 'invoice', recurring: plan._id, createdBy: plan.createdBy, date: today, dueDate: addDays(today, company.dueDays),
            ...Object.fromEntries(COPIED.map((k) => [k, copy[k]])),
        });
    } catch (err) {
        // Put the date back so the next run tries again.
        await Recurring.updateOne({ _id: plan._id }, { nextDate: plan.nextDate });
        throw err;
    }
    return true;
};

// The running plan an invoice belongs to, as its source or as one of its copies.
const planFor = (doc) => Recurring.exists({ active: true, $or: [{ source: doc._id }, ...(doc.recurring ? [{ _id: doc.recurring }] : [])] });

const runRecurring = async () => {
    // A day ahead of the server's date covers branches that are further east.
    const plans = await Recurring.find({ active: true, nextDate: { $lte: addDays(new Date().toISOString().slice(0, 10), 1) } });
    for (const plan of plans) {
        try {
            await makeDraft(plan);
        } catch (err) {
            console.error(`Repeating invoice ${plan._id} failed: ${err.message}`);
        }
    }
};

module.exports = { runRecurring, planFor, advance, EVERY: Object.keys(MONTHS) };
