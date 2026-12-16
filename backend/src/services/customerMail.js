// Automatic and one-click mail to people outside the company: customers and candidates.
const { FinDocument, Party } = require('../models/Finance');
const fin = require('./finance');
const { invoicePdf } = require('./invoicePdf');
const { enabled } = require('./mailSettings');
const { escapeHtml } = require('../utils/http');
const { mailReady, sendToCustomer, uniqueEmails } = require('../utils/mailer');

const NAMES = { quote: 'Quotation', invoice: 'Invoice', credit_note: 'Credit note' };
const money = (doc, v) => escapeHtml(`${doc.currency} ${fin.fromMinor(v, doc.currency).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`);
const outstanding = (doc) => doc.total - doc.paid - doc.credited;

// Runs an automatic email if it is switched on. It never blocks or fails the action that caused it.
const automatic = (key, send) => {
    Promise.resolve()
        .then(async () => { if (mailReady() && await enabled(key)) await send(); })
        .catch((err) => console.error(`Automatic email (${key}) failed: ${err.message}`));
};

// The address on the customer record, so mail cannot be pointed somewhere else.
const customerAddress = async (doc) => uniqueEmails([(await Party.findById(doc.customer))?.email])[0];

const documentBody = (doc, reminder) => {
    const due = outstanding(doc);
    const cell = 'style="padding:6px 8px;border-bottom:1px solid #ddd;text-align:left"';
    const lines = doc.lines.map((l) => `<tr><td ${cell}>${escapeHtml(l.description)}</td><td ${cell}>${escapeHtml(l.qty)}</td><td ${cell}>${money(doc, l.amount)}</td></tr>`).join('');
    return `
        <p>Dear ${escapeHtml(doc.buyer?.name)},</p>
        <p>${reminder
        ? `This is a reminder that ${money(doc, due)} is still to be paid on invoice ${escapeHtml(doc.number)}${doc.dueDate ? `, due on ${escapeHtml(doc.dueDate)}` : ''}. If you have already paid, please ignore this message.`
        : `Here are the details of ${NAMES[doc.kind].toLowerCase()} ${escapeHtml(doc.number)} dated ${escapeHtml(doc.date)}.`}</p>
        <table style="width:100%;border-collapse:collapse;background:#fff">
            <tr><th ${cell}>Description</th><th ${cell}>Qty</th><th ${cell}>Amount</th></tr>${lines}
        </table>
        <p>Subtotal: ${money(doc, doc.subtotal)}<br>${doc.taxTotal ? `Tax: ${money(doc, doc.taxTotal)}<br>` : ''}<strong>Total: ${money(doc, doc.total)}</strong>${doc.kind === 'invoice' && due !== doc.total ? `<br>Still to pay: ${money(doc, due)}` : ''}</p>
        ${doc.kind === 'invoice' && doc.dueDate ? `<p>Due date: ${escapeHtml(doc.dueDate)}</p>` : ''}
        ${doc.kind !== 'credit_note' && doc.seller?.bankDetails ? `<p>Payment to: ${escapeHtml(doc.seller.bankDetails)}</p>` : ''}
        <p>Regards,<br>${escapeHtml(doc.seller?.legalName)}</p>`;
};

// Throws when the mail server refuses, so a person pressing the button hears about it.
const sendDocument = async (doc, to, { reminder = false, user } = {}) => {
    const title = `${reminder ? 'Payment reminder: invoice' : NAMES[doc.kind]} ${doc.number} from ${doc.seller?.legalName}`;
    const attachments = [{ filename: `${doc.number.replace(/[^\w-]+/g, '-')}.pdf`, content: await invoicePdf(doc), contentType: 'application/pdf' }];
    await sendToCustomer(to, title, documentBody(doc, reminder), doc.seller?.email, { refType: 'document', refId: doc._id, auto: !user, byName: user?.name || '' }, attachments);
    await FinDocument.updateOne({ _id: doc._id }, { [reminder ? 'remindedAt' : 'emailedAt']: new Date() });
};

const documentIssued = (doc) => automatic('document_issued', async () => {
    const to = await customerAddress(doc);
    if (to) await sendDocument(doc, to);
});

const paymentReceipt = (invoiceId, payment) => automatic('payment_receipt', async () => {
    const doc = await FinDocument.findById(invoiceId);
    const to = doc && await customerAddress(doc);
    if (!to) return;
    const left = outstanding(doc);
    await sendToCustomer(to, `Payment received for invoice ${doc.number}`, `
        <p>Dear ${escapeHtml(doc.buyer?.name)},</p>
        <p>We have received ${money(doc, payment.amount)} on ${escapeHtml(payment.date)} against invoice ${escapeHtml(doc.number)}.</p>
        <p>${left > 0 ? `Still to pay: ${money(doc, left)}.` : 'The invoice is now fully paid. Thank you.'}</p>
        <p>Regards,<br>${escapeHtml(doc.seller?.legalName)}</p>`, doc.seller?.email, { refType: 'document', refId: doc._id });
});

// Part of the hourly checks: each overdue invoice at most once in seven days.
const overdueReminders = async () => {
    if (!mailReady() || !await enabled('overdue_reminder')) return;
    const today = new Date().toISOString().slice(0, 10);
    const stale = { $or: [{ remindedAt: null }, { remindedAt: { $lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }] };
    const due = await FinDocument.find({ kind: 'invoice', status: 'issued', dueDate: { $gt: '', $lt: today }, $expr: { $gt: ['$total', { $add: ['$paid', '$credited'] }] }, ...stale }).limit(200);
    for (const doc of due) {
        const to = await customerAddress(doc);
        if (!to) continue;
        // Marked first, so two runs at once cannot both send.
        const claimed = await FinDocument.updateOne({ _id: doc._id, ...stale }, { remindedAt: new Date() });
        if (!claimed.modifiedCount) continue;
        await sendDocument(doc, to, { reminder: true }).catch((err) => console.error(`Overdue reminder ${doc.number} failed: ${err.message}`));
    }
};

const ROUNDS = { screening: 'screening call', interview: 'interview', final: 'final discussion' };
const MODES = { phone: 'by phone', video: 'by video call', in_person: 'in person' };

const candidateMail = (application, subject, paragraphs, attachments) => application.email && sendToCustomer(
    application.email, subject,
    [`Dear ${application.firstName},`, ...paragraphs, 'Regards,\nKAM Global AI Recruitment Team'].map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join(''),
    process.env.EMAIL_USER, { refType: 'application', refId: application._id }, attachments
);

// A calendar file the candidate can open to put the interview in their diary. The same UID on a
// change or cancellation updates the entry instead of adding another.
const calendarFile = (application, interview, cancelled) => {
    const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const safe = (s) => String(s || '').replace(/([\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
    return [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KAM Global//Recruitment//EN', `METHOD:${cancelled ? 'CANCEL' : 'PUBLISH'}`, 'BEGIN:VEVENT',
        `UID:${interview._id}@kamglobalai.com`, `DTSTAMP:${stamp(new Date())}`, `SEQUENCE:${Math.floor(Date.now() / 1000)}`,
        `DTSTART:${stamp(interview.scheduledAt)}`, `DTEND:${stamp(new Date(interview.scheduledAt.getTime() + 45 * 60000))}`,
        `SUMMARY:${safe(`${ROUNDS[interview.round]} with KAM Global: ${application.position}`)}`,
        interview.meetingLink ? `LOCATION:${safe(interview.meetingLink)}` : null,
        `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR', '',
    ].filter((line) => line !== null).join('\r\n');
};

const interviewInvite = (application, interview, jobLocation) => automatic('interview_invite', () => {
    const kuwait = /kuwait|hawally/i.test(jobLocation || '');
    const when = interview.scheduledAt.toLocaleString('en-GB', { timeZone: kuwait ? 'Asia/Kuwait' : 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'short' });
    const cancelled = interview.outcome === 'cancelled';
    const attachments = [{ filename: 'interview.ics', content: calendarFile(application, interview, cancelled), contentType: 'text/calendar' }];
    return candidateMail(application, `${cancelled ? 'Cancelled: your' : 'Your'} ${ROUNDS[interview.round]} for ${application.position}`, cancelled ? [
        `The ${ROUNDS[interview.round]} planned for ${when} (${kuwait ? 'Kuwait' : 'India'} time) is cancelled.`,
    ] : [
        `We would like to meet you for the ${ROUNDS[interview.round]} for the ${application.position} position, ${MODES[interview.mode]}.`,
        `Date and time: ${when} (${kuwait ? 'Kuwait' : 'India'} time).`,
        ...(interview.meetingLink ? [`Join here: ${interview.meetingLink}`] : []),
        'If this time does not suit you, reply to this email.',
    ], attachments);
});

const STATUS_TEXT = {
    shortlisted: 'Your application has been shortlisted. Our team will contact you about the next step.',
    hired: 'We are pleased to tell you that you have been selected. Our team will contact you with the details.',
    rejected: 'After careful review we will not be taking your application further this time. We wish you well, and you are welcome to apply again.',
};

const applicationStatus = (application) => {
    if (!STATUS_TEXT[application.status]) return;
    automatic('application_status', () => candidateMail(application, `Your application for ${application.position}`, [STATUS_TEXT[application.status]]));
};

module.exports = { calendarFile, NAMES, outstanding, sendDocument, documentIssued, paymentReceipt, overdueReminders, interviewInvite, applicationStatus };
