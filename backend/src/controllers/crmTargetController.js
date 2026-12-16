// Monthly sales targets, and how far won deals have got towards them.
const mongoose = require('mongoose');
const CrmDeal = require('../models/CrmDeal');
const User = require('../models/User');
const { Target } = require('../models/Extras');
const { audit } = require('../services/audit');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const sees = (req, id) => !req.crmOwners || req.crmOwners.some((o) => String(o) === String(id));
const maySet = async (req) => req.user.role === 'super_admin' || (req.crm.includes('edit') && (!req.crmOwners || req.crmOwners.length > 1));

// @route   GET /api/admin/crm/targets?month=
const listTargets = async (req, res) => {
    const month = /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : new Date().toISOString().slice(0, 7);
    const start = new Date(`${month}-01T00:00:00Z`);
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const targets = (await Target.find({ month }).populate('user', 'name')).filter((t) => t.user && sees(req, t.user._id));
    const data = await Promise.all(targets.map(async (t) => {
        const deals = await CrmDeal.find({ owner: t.user._id, currency: t.currency, status: { $ne: 'cancelled' }, createdAt: { $gte: start, $lt: end } }).select('contractValue').lean();
        return { _id: t._id, user: t.user.name, currency: t.currency, amount: t.amount, won: deals.reduce((s, d) => s + d.contractValue, 0), deals: deals.length };
    }));
    const canSet = await maySet(req);
    const people = canSet ? (await User.find({ active: true }).select('name').sort({ name: 1 })).filter((u) => sees(req, u._id)) : [];
    res.json({ success: true, month, data, canSet, people });
};

// @route   POST /api/admin/crm/targets   { user, month, currency, amount }
const saveTarget = async (req, res) => {
    const { user, month, currency, amount } = req.body || {};
    if (!(await maySet(req)) || !mongoose.isValidObjectId(user) || !sees(req, user)) return fail(res, 403, 'You cannot set this target');
    await Target.updateOne({ user, month, currency }, { amount }, { upsert: true, runValidators: true });
    await audit(req, 'update', 'sales target', { id: user, label: `${month}: ${currency} ${amount}` });
    return res.status(201).json({ success: true });
};

module.exports = { listTargets, saveTarget };
