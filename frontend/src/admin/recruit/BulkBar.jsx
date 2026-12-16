import { useState } from 'react';
import { adminRequest } from '../session';
import { ErrorNote } from '../AdminUi';
import { APP_STATUSES, appStatusLabel } from '../format';

// One action on the ticked candidates, always confirmed with the number of people it touches.
const BulkBar = ({ ids, onDone }) => {
    const [writing, setWriting] = useState(false);
    const [mail, setMail] = useState({ subject: '', message: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const many = `${ids.length} candidate${ids.length === 1 ? '' : 's'}`;

    const send = async (body, question) => {
        if (!window.confirm(question)) return;
        setError('');
        setBusy(true);
        try {
            const { data } = await adminRequest('/api/admin/applications/bulk', { body: { ids, ...body } });
            if (data.failed) window.alert(`${data.done} done, ${data.failed} could not be done.`);
            onDone();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="adm-card">
            <div className="adm-filters">
                <strong>{many} selected</strong>
                <select aria-label="Move selected to" value="" disabled={busy} onChange={(e) => send({ status: e.target.value }, `Move ${many} to ${appStatusLabel(e.target.value)}?`)}>
                    <option value="" disabled>Move to…</option>
                    {APP_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <button type="button" className="adm-btn" onClick={() => setWriting((v) => !v)}>Email</button>
                <button type="button" className="adm-btn" disabled={busy} onClick={() => { const tag = window.prompt(`Tag to add to ${many}`)?.trim(); if (tag) send({ tag }, `Add the tag “${tag}” to ${many}?`); }}>Add tag</button>
            </div>
            {writing && (
                <form className="adm-form" onSubmit={(e) => { e.preventDefault(); send(mail, `Send this email to ${many}?`); }}>
                    <input required maxLength={150} aria-label="Subject" placeholder="Subject" value={mail.subject} onChange={(e) => setMail((m) => ({ ...m, subject: e.target.value }))} />
                    <textarea required rows={4} maxLength={4000} aria-label="Message" placeholder="Message. “Dear (name)” and a sign-off are added." value={mail.message} onChange={(e) => setMail((m) => ({ ...m, message: e.target.value }))} />
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Send to {many}</button></div>
                </form>
            )}
            <ErrorNote>{error}</ErrorNote>
        </div>
    );
};

export default BulkBar;
