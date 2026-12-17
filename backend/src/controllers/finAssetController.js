// Fixed assets with monthly depreciation, and the words that fill in a bank line's note on import.
const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const { FixedAsset, BankRule } = require('../models/Finance');
const { Asset: HrAsset } = require('../models/Extras');
const { audit } = require('../services/audit');
const { isDay } = require('../services/hr');
const fin = require('../services/finance');
const { schedule, accumulated } = require('../services/depreciation');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const oid = (id) => mongoose.isValidObjectId(id);
const today = () => new Date().toISOString().slice(0, 10);

// The equipment record in HR with the same tag in the same branch shows who holds the asset.
const holders = async (rows) => {
    const found = await HrAsset.find({ tag: { $in: rows.map((a) => a.tag) } }).populate('holder', 'name').select('tag branch status holder').lean();
    return new Map(found.map((h) => [`${h.branch}-${h.tag}`, h]));
};

const present = (a, branch, held) => {
    const c = branch.currency;
    const dep = accumulated(a, today());
    return {
        _id: a._id, branch: a.branch, tag: a.tag, name: a.name, category: a.category, purchaseDate: a.purchaseDate, lifeYears: a.lifeYears, method: a.method, wdvRate: a.wdvRate,
        heldBy: held?.holder?.name || '', hrStatus: held?.status || '',
        costBooked: a.costBooked, status: a.status, disposedOn: a.disposedOn, note: a.note, currency: c,
        cost: fin.fromMinor(a.cost, c), salvage: fin.fromMinor(a.salvage, c), proceeds: fin.fromMinor(a.proceeds, c),
        depreciation: fin.fromMinor(dep, c), bookValue: fin.fromMinor(a.cost - dep, c),
    };
};
const find = async (req, id) => (oid(id) ? FixedAsset.findOne(fin.branchFilter(req, { _id: id })) : null);

// @route   GET /api/admin/fin/assets
const listAssets = async (req, res) => {
    const branches = new Map((await Branch.find().lean()).map((b) => [String(b._id), b]));
    const rows = await FixedAsset.find(fin.branchFilter(req)).sort({ tag: 1 }).limit(2000);
    const held = await holders(rows);
    res.json({ success: true, data: rows.map((a) => present(a, branches.get(String(a.branch)), held.get(`${a.branch}-${a.tag}`))) });
};
const FIELDS = ['tag', 'name', 'category', 'purchaseDate', 'lifeYears', 'method', 'wdvRate', 'costBooked', 'note'];
// @route   POST|PATCH /api/admin/fin/assets(/:id)
const saveAsset = async (req, res) => {
    let asset = new FixedAsset();
    if (req.params.id) asset = await find(req, req.params.id);
    if (!asset) return fail(res, 404, 'Not found');
    if (req.params.id && asset.status === 'disposed') return fail(res, 400, 'A disposed asset cannot be changed');
    const branch = await fin.findBranch(req, req.body?.branch ?? asset.branch);
    if (!branch) return fail(res, 400, 'Choose a branch');
    const body = req.body || {};
    FIELDS.forEach((k) => { if (body[k] !== undefined) asset[k] = body[k]; });
    asset.branch = branch._id;
    if (body.cost !== undefined) asset.cost = fin.toMinor(body.cost, branch.currency);
    if (body.salvage !== undefined) asset.salvage = fin.toMinor(body.salvage || 0, branch.currency);
    if (Number.isNaN(asset.cost) || Number.isNaN(asset.salvage)) return fail(res, 400, 'Check the cost and the scrap value');
    if (!isDay(asset.purchaseDate)) return fail(res, 400, 'Choose the purchase date');
    if (asset.salvage >= asset.cost) return fail(res, 400, 'The scrap value must be less than the cost');
    if (asset.method === 'wdv' && !(asset.wdvRate > 0)) return fail(res, 400, 'Enter the yearly rate for written-down value');
    const locked = fin.lockError(await fin.companyFor(branch), asset.purchaseDate);
    if (locked && (asset.isNew || asset.isModified('cost') || asset.isModified('purchaseDate'))) return fail(res, 400, locked);
    await asset.validate();
    await asset.save();
    await audit(req, req.params.id ? 'update' : 'create', 'fixed asset', { id: asset._id, label: `${asset.tag} ${asset.name}` });
    return res.status(req.params.id ? 200 : 201).json({ success: true, data: present(asset, branch) });
};
// @route   POST /api/admin/fin/assets/:id/dispose   { date, proceeds }
const disposeAsset = async (req, res) => {
    const asset = await find(req, req.params.id);
    if (!asset || asset.status !== 'active') return fail(res, 404, 'Not found');
    const branch = await Branch.findById(asset.branch);
    const proceeds = fin.toMinor(req.body?.proceeds || 0, branch.currency);
    if (!isDay(req.body?.date) || req.body.date < asset.purchaseDate || Number.isNaN(proceeds)) return fail(res, 400, 'Enter the date and what it was sold for (0 if scrapped)');
    const locked = fin.lockError(await fin.companyFor(branch), req.body.date);
    if (locked) return fail(res, 400, locked);
    const equipment = await HrAsset.findOne({ tag: asset.tag, branch: asset.branch });
    if (equipment?.holder) return fail(res, 400, 'This equipment is still issued to an employee in HR. Take it back first');
    if (equipment) await HrAsset.updateOne({ _id: equipment._id }, { status: 'retired' });
    Object.assign(asset, { status: 'disposed', disposedOn: req.body.date, proceeds });
    await asset.save();
    await audit(req, 'dispose', 'fixed asset', { id: asset._id, label: `${asset.tag} ${asset.name}` });
    return res.json({ success: true, data: present(asset, branch) });
};
// @route   GET /api/admin/fin/assets/:id/schedule
const assetSchedule = async (req, res) => {
    const asset = await find(req, req.params.id);
    if (!asset) return fail(res, 404, 'Not found');
    const branch = await Branch.findById(asset.branch);
    const c = branch.currency;
    let book = asset.cost;
    const rows = schedule(asset, '9999-12-31').map((r) => {
        book -= r.amount;
        return { month: r.month, depreciation: fin.fromMinor(r.amount, c), bookValue: fin.fromMinor(book, c) };
    });
    return res.json({ success: true, data: { currency: c, rows } });
};

// ---- Bank rules ----
// @route   GET /api/admin/fin/bank-rules?branch=
const listRules = async (req, res) => res.json({ success: true, data: await BankRule.find(fin.branchFilter(req, oid(req.query.branch) ? { branch: new mongoose.Types.ObjectId(String(req.query.branch)) } : {})).sort({ contains: 1 }).limit(200) });
// @route   POST /api/admin/fin/bank-rules   { branch, contains, note }
const addRule = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 400, 'Choose a branch');
    const rule = await BankRule.create({ branch: branch._id, contains: req.body?.contains, note: req.body?.note });
    await audit(req, 'create', 'bank rule', { id: rule._id, label: `${rule.contains} → ${rule.note}` });
    return res.status(201).json({ success: true, data: rule });
};
// @route   DELETE /api/admin/fin/bank-rules/:id
const removeRule = async (req, res) => {
    const rule = oid(req.params.id) ? await BankRule.findOne(fin.branchFilter(req, { _id: req.params.id })) : null;
    if (!rule) return fail(res, 404, 'Not found');
    await rule.deleteOne();
    return res.json({ success: true });
};

module.exports = { listAssets, saveAsset, disposeAsset, assetSchedule, listRules, addRule, removeRule };
