/*
 * Role permissions for ERP modules: which actions a role may take, and on whose records.
 * New modules (HRM, Finance) are added to MODULES. The older website areas (jobs, applications,
 * enquiries, resources) are still governed by permissions.js.
 */
const Role = require('../models/Role');
const User = require('../models/User');
const Employee = require('../models/Employee');
const secrets = require('./secrets');
const { ROLES } = require('../models/User');

const MODULES = {
    crm: { actions: ['view', 'edit', 'delete', 'export'], scopes: ['own', 'team', 'all'] },
    hrm: { actions: ['view', 'edit', 'approve', 'sensitive'], scopes: ['own', 'team', 'branch', 'all'] },
    fin: { actions: ['view', 'edit', 'approve', 'export'], scopes: ['branch', 'all'] },
    pay: { actions: ['view', 'edit', 'approve'], scopes: ['branch', 'all'] },
    audit: { actions: ['view'], scopes: ['all'] },
};

const grant = (actions, scope = 'all') => ({ actions, scope });
const DEFAULTS = {
    super_admin: { pay: grant(MODULES.pay.actions), crm: grant(MODULES.crm.actions), hrm: grant(MODULES.hrm.actions), fin: grant(MODULES.fin.actions), audit: grant(['view']) },
    admin: { crm: grant(MODULES.crm.actions), hrm: grant(['view', 'edit', 'approve']), fin: grant(['view', 'export']), audit: grant(['view']) },
    finance_manager: { crm: grant(['view']), fin: grant(MODULES.fin.actions), pay: grant(['view', 'approve']) },
    accountant: { fin: grant(['view', 'edit', 'export']), pay: grant(['view']) },
    hr: { hrm: grant(MODULES.hrm.actions), pay: grant(['view', 'edit']) },
    recruiter: { hrm: grant(['view', 'edit']) },
    sales: { crm: grant(['view', 'edit', 'export'], 'own') },
    department_manager: { crm: grant(['view'], 'team'), hrm: grant(['view', 'approve'], 'team') },
    viewer: { crm: grant(['view']) },
};

// Every other action is meaningless without "view". An unknown scope falls back to the narrowest.
const cleanGrant = (module, input) => {
    const { actions, scopes } = MODULES[module];
    let chosen = actions.filter((a) => input?.actions?.includes(a));
    if (chosen.length && !chosen.includes('view')) chosen = ['view', ...chosen];
    return { actions: chosen, scope: scopes.includes(input?.scope) ? input.scope : scopes[0] };
};

// Everyone with an employee record can use self service for it, whatever their role.
// Super Admin always has everything, so nobody can lock themselves out.
const grantFor = async (role, module) => {
    if (role === 'super_admin') return { actions: [...MODULES[module].actions], scope: 'all' };
    const saved = (await Role.findOne({ key: role }).lean())?.grants?.[module];
    return cleanGrant(module, saved || DEFAULTS[role]?.[module]);
};

// The user plus everyone who reports to them, directly or through others.
const teamIds = async (userId) => {
    const ids = [String(userId)];
    let level = [userId];
    while (level.length) {
        const next = await User.find({ reportsTo: { $in: level }, _id: { $nin: ids } }).distinct('_id');
        ids.push(...next.map(String));
        level = next;
    }
    return ids;
};

// The record owners a user may work with in a module; null means no restriction.
const visibleOwners = async (user, scope) => {
    if (scope === 'all') return null;
    const ids = scope === 'team' ? await teamIds(user._id) : [String(user._id)];
    return ids.map((id) => new User.base.Types.ObjectId(id));
};

const rolesWithAction = async (module, action) => {
    const custom = await Role.find({ custom: true }).distinct('key');
    const keys = [...ROLES, ...custom];
    const grants = await Promise.all(keys.map((key) => grantFor(key, module)));
    return keys.filter((_key, i) => grants[i].actions.includes(action));
};

const isRole = async (role) => ROLES.includes(role) || Boolean(await Role.exists({ key: String(role), custom: true }));

const mustEnableTwoFactor = async (user) => {
    if (process.env.REQUIRE_2FA !== 'true' || user.twoFactorEnabled || !secrets.ready()) return false;
    if (user.role === 'super_admin') return true;
    const [hrm, money, pay] = await Promise.all(['hrm', 'fin', 'pay'].map((m) => grantFor(user.role, m)));
    return hrm.actions.includes('sensitive') || [...money.actions, ...pay.actions].some((a) => a === 'edit' || a === 'approve');
};

// The signed-in user as the admin panel sees it.
const sessionUser = async (user) => {
    const custom = ROLES.includes(user.role) ? null : await Role.findOne({ key: user.role }).lean();
    const crm = await grantFor(user.role, 'crm');
    const hrm = await grantFor(user.role, 'hrm');
    return {
        ...user.toJSON(),
        photo: (await User.findById(user._id).select('photo').lean())?.photo || '',
        mustEnableTwoFactor: await mustEnableTwoFactor(user),
        crm: crm.actions,
        crmScope: crm.scope,
        hrm: hrm.actions,
        fin: (await grantFor(user.role, 'fin')).actions,
        employee: Boolean(await Employee.exists({ user: user._id })),
        audit: (await grantFor(user.role, 'audit')).actions,
        pay: (await grantFor(user.role, 'pay')).actions,
        ...(custom ? { roleName: custom.name } : {}),
    };
};

module.exports = { MODULES, cleanGrant, grantFor, teamIds, visibleOwners, rolesWithAction, isRole, sessionUser, mustEnableTwoFactor };
