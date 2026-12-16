import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { ErrorNote, Field, Badge } from '../AdminUi';
import { formatDate } from '../format';

const EMAIL = '/api/admin/core/email';

// Starting points only; the person edits before sending.
const TEMPLATES = {
    lead: [
        ['Introduction', 'Introduction from KAM Global AI', 'Thank you for your interest in KAM Global AI. We would like to understand what you need and how we can help. When would be a good time for a short call?'],
        ['Follow-up', 'Following up on our conversation', 'I am following up on our recent conversation. Please let me know if you have any questions, or if there is anything more you need from us.'],
        ['Proposal', 'Our proposal', 'Please find our proposal attached. We would be glad to walk you through it.'],
    ],
    enquiry: [['Reply', 'Your enquiry to KAM Global AI', 'Thank you for contacting us. ']],
    application: [
        ['Ask for documents', 'Documents needed for your application', 'To take your application forward, please send us the following documents:\n'],
        ['Next steps', 'The next step for your application', 'Thank you for your application. The next step is '],
    ],
    employee: [['Letter', 'A letter from HR', 'Please find the letter attached.']],
    party: [['Statement', 'Your account with us', 'Please find the details of your account attached.']],
};

const BLANK = { to: '', subject: '', message: '' };

const Compose = ({ type, id, view, onSent }) => {
    const [form, setForm] = useState(() => ({ ...BLANK, to: view.addresses[0]?.email || '', subject: '' }));
    const [file, setFile] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(0);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const first = view.addresses.find((a) => a.email === form.to)?.name?.split(' ')[0] || '';

    const use = (name) => {
        const [, subject, text] = TEMPLATES[type].find((t) => t[0] === name);
        setForm((f) => ({ ...f, subject, message: `Dear ${first || 'Sir/Madam'},\n\n${text}` }));
    };
    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setBusy(true);
        const body = new FormData();
        Object.entries({ type, id, ...form }).forEach(([k, v]) => body.append(k, v));
        if (file) body.append('file', file);
        try {
            await adminRequest(EMAIL, { body });
            setForm((f) => ({ ...BLANK, to: f.to }));
            setFile(null);
            setSent((n) => n + 1);
            onSent();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form className="adm-form" onSubmit={submit}>
            <Field label="To"><select value={form.to} onChange={set('to')}>{view.addresses.map((a) => <option key={a.email} value={a.email}>{a.name ? `${a.name} <${a.email}>` : a.email}</option>)}</select></Field>
            <Field label="Start from"><select value="" onChange={(e) => use(e.target.value)}><option value="" disabled>Blank message</option>{TEMPLATES[type].map(([name]) => <option key={name} value={name}>{name}</option>)}</select></Field>
            <Field label="Subject *"><input required maxLength={200} value={form.subject} onChange={set('subject')} /></Field>
            <Field label="Message *"><textarea required rows={8} maxLength={8000} value={form.message} onChange={set('message')} /></Field>
            <Field label="Attachment" hint="PDF, image or Office file, up to 5 MB."><input key={sent} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx" onChange={(e) => setFile(e.target.files[0] || null)} /></Field>
            <p className="adm-muted">Your name is added at the end, and replies come to your own email address.</p>
            <ErrorNote>{error}</ErrorNote>
            {sent > 0 && !busy && !error && <p className="adm-success" role="status">Email sent.</p>}
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>{busy ? 'Sending…' : 'Send email'}</button></div>
        </form>
    );
};

const Opened = ({ type, id, onSent }) => {
    const { data, error, stale, reload } = useAdminData(`${EMAIL}?type=${type}&id=${id}`);
    const view = (data || stale)?.data;
    if (!view) return <ErrorNote>{error}</ErrorNote>;
    return (
        <>
            {!view.ready && <p className="adm-error" role="alert">Email is not set up on the server yet, so nothing can be sent.</p>}
            {view.addresses.length === 0
                ? <p className="adm-muted">There is no email address on this record. Add one first.</p>
                : <Compose type={type} id={id} view={view} onSent={() => { reload(); onSent?.(); }} />}
            {view.history.length > 0 && (
                <>
                    <h3>Emails sent from here</h3>
                    <ul className="adm-notes">
                        {view.history.map((m) => (
                            <li key={m._id}>
                                <p><strong>{m.subject}</strong> <Badge value={m.status === 'sent' ? 'active' : 'closed'} label={m.status === 'sent' ? (m.auto ? 'Automatic' : 'Sent') : 'Not sent'} /></p>
                                {m.body && <p className="adm-pre">{m.body}</p>}
                                <small>To {m.to} · {m.byName || 'System'} · {formatDate(m.createdAt, true)}{m.attachment && ` · ${m.attachment}`}</small>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </>
    );
};

// On a record: nothing is loaded until it is opened. `plain` leaves out the card around it.
const EmailBox = ({ type, id, onSent, plain }) => {
    const [open, setOpen] = useState(false);
    return (
        <details className={plain ? undefined : 'adm-card fin-noprint'} onToggle={(e) => setOpen(e.target.open)}>
            <summary>Send an email</summary>
            {open && <Opened type={type} id={id} onSent={onSent} />}
        </details>
    );
};

export default EmailBox;
