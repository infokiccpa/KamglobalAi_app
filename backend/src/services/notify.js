// Short emails telling people something is waiting for them or has been decided.
// They never block or fail the action that caused them.
const User = require('../models/User');
const { escapeHtml } = require('../utils/http');
const { sendNotice, staffEmails } = require('../utils/mailer');

const site = () => process.env.SITE_URL || 'https://kamglobalai.com';

const send = (find, subject, lines) => {
    Promise.resolve()
        .then(find)
        .then((to) => (to.length ? sendNotice(to, subject, [...lines.map(escapeHtml), `<a href="${escapeHtml(site())}/admin">Open the admin panel</a>`]) : null))
        .catch((err) => console.error(`Notification failed: ${err.message}`));
};

// The employee's manager, or HR when nobody is set above them.
const approverOf = async (employee) => {
    const user = employee.user ? await User.findById(employee.user).populate('reportsTo', 'email active') : null;
    return user?.reportsTo?.active ? [user.reportsTo.email] : staffEmails(['hr']);
};

const emailOf = async (employee) => {
    const user = employee.user ? await User.findById(employee.user).select('email') : null;
    return [user?.email || employee.workEmail].filter(Boolean);
};

const toApprover = (employee, subject, lines) => send(() => approverOf(employee), subject, lines);
const toEmployee = (employee, subject, lines) => send(() => emailOf(employee), subject, lines);

module.exports = { toApprover, toEmployee, approverOf, emailOf };
