const crypto = require('crypto');
const CrmLead = require('../models/CrmLead');
const CrmDeal = require('../models/CrmDeal');
const Role = require('../models/Role');
const User = require('../models/User');
const { ROLES } = require('../models/User');
const { MODULES, cleanGrant, grantFor } = require('../services/access');
const { audit, diff } = require('../services/audit');
const lists = require('../services/crmLists');

const fail = (res, status, error) => res.status(status).json({ success: false, error });

// @route   GET /api/admin/crm/settings
const getSettings = (_req, res) => res.json({ success: true, data: { lists: lists.current(), fixed: lists.FIXED } });

// Which lead field holds each list's values, to stop a value being removed while records still use it.
const LEAD_FIELDS = { stages: 'stage', sources: 'source', currentStatuses: 'currentStatus', currencies: 'currency' };

// @route   PUT /api/admin/crm/settings
const saveSettings = async (req, res) => {
    const before = lists.current();
    const next = { ...before };
    for (const key of Object.keys(lists.LISTS)) {
        if (req.body?.[key] !== undefined) next[key] = lists.tidy(key, req.body[key]);
    }
    const badCurrency = next.currencies.find((c) => !Intl.supportedValuesOf('currency').includes(c));
    if (badCurrency) return fail(res, 400, `"${badCurrency}" is not a currency code. Use three letters such as USD or INR.`);

    for (const [key, field] of Object.entries(LEAD_FIELDS)) {
        const removed = before[key].filter((v) => !next[key].includes(v));
        if (!removed.length) continue;
        const used = await CrmLead.findOne({ deletedAt: null, [field]: { $in: removed } }).select(field).lean();
        const deal = key === 'currencies' && !used ? await CrmDeal.findOne({ currency: { $in: removed } }).lean() : null;
        if (used || deal) {
            return fail(res, 400, `"${(used || deal)[field]}" is still used by some records. Change those first, then remove it.`);
        }
    }

    await lists.saveLists(next);
    const changes = diff(before, next, Object.keys(lists.LISTS));
    if (changes.length) await audit(req, 'update', 'crm lists', { label: 'Dropdown lists' }, changes);
    Object.entries(next).forEach(([key, values]) => lists.apply(key, values));
    getSettings(req, res);
};

const roleRows = async () => {
    const custom = await Role.find({ custom: true }).sort({ name: 1 }).lean();
    const rows = [
        ...ROLES.map((key) => ({ key, custom: false })),
        ...custom.map((r) => ({ key: r.key, name: r.name, custom: true })),
    ];
    return Promise.all(rows.map(async (row) => {
        const crm = await grantFor(row.key, 'crm');
        const hrm = await grantFor(row.key, 'hrm');
        const money = await grantFor(row.key, 'fin');
        return {
            ...row,
            permissions: crm.actions,
            scope: crm.scope,
            hrm: { permissions: hrm.actions, scope: hrm.scope },
            fin: { permissions: money.actions, scope: money.scope },
            pay: await grantFor(row.key, 'pay').then((g) => ({ permissions: g.actions, scope: g.scope })),
            audit: (await grantFor(row.key, 'audit')).actions.includes('view'),
            users: await User.countDocuments({ role: row.key }),
        };
    }));
};

const summary = (row) => ({
    permissions: row.permissions.join(', '), scope: row.scope, audit: row.audit ? 'yes' : 'no',
    hrPermissions: row.hrm.permissions.join(', '), hrScope: row.hrm.scope,
    financePermissions: row.fin.permissions.join(', '), financeScope: row.fin.scope,
});

// @route   GET /api/admin/crm/roles
const listRoles = async (_req, res) => res.json({
    success: true, permissions: MODULES.crm.actions, scopes: MODULES.crm.scopes, hrm: MODULES.hrm, fin: MODULES.fin, pay: MODULES.pay, data: await roleRows(),
});

// @route   POST /api/admin/crm/roles
const createRole = async (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 50);
    if (!name) return fail(res, 400, 'Name the role');
    const taken = (await Role.find({ custom: true }).lean()).some((r) => r.name.toLowerCase() === name.toLowerCase());
    if (taken) return fail(res, 409, 'A role with this name already exists');
    // The prefix keeps custom roles from ever matching a built-in role and picking up its access.
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const key = `crm_${slug || 'role'}_${crypto.randomBytes(3).toString('hex')}`;
    // A new role sees only its own records until someone widens it.
    const crm = cleanGrant('crm', { actions: req.body?.permissions, scope: req.body?.scope || 'own' });
    await Role.create({ key, name, custom: true, grants: { crm } });
    await audit(req, 'create', 'role', { id: key, label: name }, diff({}, { permissions: crm.actions, scope: crm.scope }, ['permissions', 'scope']));
    res.status(201).json({ success: true, data: await roleRows() });
};

// @route   PATCH /api/admin/crm/roles/:key
const updateRole = async (req, res) => {
    const { key } = req.params;
    if (key === 'super_admin') return fail(res, 400, 'Super Admin always has full access');
    const builtIn = ROLES.includes(key);
    const saved = await Role.findOne({ key });
    if (!builtIn && !saved?.custom) return fail(res, 404, 'Role not found');

    const before = (await roleRows()).find((r) => r.key === key);
    const role = saved || new Role({ key, name: key, custom: false });
    const crm = await grantFor(key, 'crm');
    const grants = { ...(role.grants || {}) };
    grants.crm = cleanGrant('crm', {
        actions: req.body?.permissions ?? crm.actions,
        scope: req.body?.scope ?? crm.scope,
    });
    if (req.body?.audit !== undefined) grants.audit = cleanGrant('audit', { actions: req.body.audit ? ['view'] : [] });
    for (const module of ['hrm', 'fin', 'pay']) {
        const change = req.body?.[module];
        if (change === undefined) continue;
        const current = await grantFor(key, module);
        grants[module] = cleanGrant(module, { actions: change.permissions ?? current.actions, scope: change.scope ?? current.scope });
    }
    role.grants = grants;
    role.markModified('grants');
    await role.save();

    const rows = await roleRows();
    const after = rows.find((r) => r.key === key);
    await audit(req, 'update', 'role', { id: key, label: before.name || key }, diff(summary(before), summary(after), ['permissions', 'scope', 'audit', 'hrPermissions', 'hrScope', 'financePermissions', 'financeScope']));
    res.json({ success: true, data: rows });
};

// @route   DELETE /api/admin/crm/roles/:key
const deleteRole = async (req, res) => {
    const role = await Role.findOne({ key: req.params.key, custom: true });
    if (!role) return fail(res, 404, 'Only roles you created can be deleted');
    const users = await User.countDocuments({ role: role.key });
    if (users) return fail(res, 400, `${users} user(s) still have this role. Give them another role first.`);
    await role.deleteOne();
    await audit(req, 'delete', 'role', { id: role.key, label: role.name });
    res.json({ success: true, data: await roleRows() });
};

module.exports = { getSettings, saveSettings, listRoles, createRole, updateRole, deleteRole };
