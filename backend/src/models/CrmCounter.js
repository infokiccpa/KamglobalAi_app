const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({ _id: String, value: { type: Number, default: 0 } });
const CrmCounter = mongoose.model('CrmCounter', counterSchema, 'crm_counters');

// Reserves `count` numbers in one atomic step, so two people saving at once never get the same ID.
CrmCounter.reserve = async (key, prefix, count = 1) => {
    const doc = await CrmCounter.findByIdAndUpdate(key, { $inc: { value: count } }, { new: true, upsert: true });
    const first = doc.value - count + 1;
    return Array.from({ length: count }, (_, i) => `${prefix}-${String(first + i).padStart(5, '0')}`);
};

module.exports = CrmCounter;
