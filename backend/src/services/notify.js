// Tells people something is waiting for them or has been decided: a notice in the admin panel, and an
// email when mail is set up. It never blocks or fails the action that caused it.
const Notification = require('../models/Notification');
const User = require('../models/User');
const { escapeHtml } = require('../utils/http');
const { sendNotice } = require('../utils/mailer');
const { enabled } = require('./mailSettings');
const { rolesWithAction, grantFor } = require('./access');

const site = () => process.env.SITE_URL || 'https://kamglobalai.com';

// `people` are { _id, email }; someone without a login has no _id and only gets the email.
const notifyPeople = async (people, title, lines, link = '/admin') => {
    const withLogin = people.filter((p) => p._id);
    if (withLogin.length) await Notification.insertMany(withLogin.map((p) => ({ user: p._id, title: title.slice(0, 200), detail: lines.join(' ').slice(0, 600), link })));
    const to = people.map((p) => p.email).filter(Boolean);
    // The notice in the panel is always made; the email can be switched off.
    if (to.length && await enabled('staff_notices')) await sendNotice(to, title, [...lines.map(escapeHtml), `<a href="${escapeHtml(site() + link)}">Open the admin panel</a>`]);
};

const later = (find, title, lines, link) => {
    Promise.resolve()
        .then(find)
        .then((people) => notifyPeople(people, title, lines, link))
        .catch((err) => console.error(`Notification failed: ${err.message}`));
};

const hrPeople = () => User.find({ active: true, role: 'hr' }).select('email');

// The employee's manager, or HR when nobody is set above them.
const approverOf = async (employee) => {
    const user = employee.user ? await User.findById(employee.user).populate('reportsTo', 'email active') : null;
    return user?.reportsTo?.active ? [user.reportsTo] : hrPeople();
};

const personOf = async (employee) => {
    const user = employee.user ? await User.findById(employee.user).select('email') : null;
    return user ? [user] : [{ email: employee.workEmail }];
};

const toApprover = (employee, title, lines, link = '/admin/hr/approvals') => later(() => approverOf(employee), title, lines, link);
const toEmployee = (employee, title, lines, link = '/admin/me') => later(() => personOf(employee), title, lines, link);

const toUser = (id, title, lines, link) => later(() => User.find({ _id: id, active: true }).select('email'), title, lines, link);

// Email only, for someone who has not signed in yet.
const toAddress = (email, title, lines, link) => later(() => [{ email }], title, lines, link);

// Everyone who may take this action for a branch, other than the person who caused it.
const toRole = (module, action, { branch, except }, title, lines, link) => later(async () => {
    const roles = await rolesWithAction(module, action);
    const users = await User.find({ active: true, role: { $in: roles }, _id: { $ne: except } }).select('email role branch');
    const scopes = new Map(await Promise.all(roles.map(async (role) => [role, (await grantFor(role, module)).scope])));
    return users.filter((u) => scopes.get(u.role) === 'all' || String(u.branch) === String(branch));
}, title, lines, link);

module.exports = { notifyPeople, hrPeople, toApprover, toEmployee, toUser, toRole, toAddress };
