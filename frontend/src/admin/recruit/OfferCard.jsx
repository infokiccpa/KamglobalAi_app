import { useState } from 'react';
import { useSend } from '../useSend';
import { ErrorNote, Field, Badge } from '../AdminUi';
import { formatDate } from '../format';

const LABELS = { pending: 'Waiting for approval', approved: 'Approved, not sent', sent: 'Sent, waiting for an answer', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn' };
const BADGE = { pending: 'pending', approved: 'reviewed', sent: 'interview', accepted: 'hired', declined: 'rejected', withdrawn: 'closed' };
const BLANK = { designation: '', branch: '', salary: '', joiningDate: '', validUntil: '' };

const OfferCard = ({ application, onChange }) => {
    const url = `/api/admin/applications/${application._id}/offer`;
    const { res, error, send } = useSend(url);
    const [form, setForm] = useState(BLANK);
    const [letter, setLetter] = useState(null);
    const [sent, setSent] = useState(null);
    const [busy, setBusy] = useState(false);
    if (!res) return <ErrorNote>{error}</ErrorNote>;

    const offer = res.data;
    const open = offer && ['pending', 'approved', 'sent'].includes(offer.status) && !offer.expired;
    const closed = ['hired', 'rejected'].includes(application.status);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const run = async (target, body) => {
        setBusy(true);
        const done = await send(target, { body });
        setBusy(false);
        if (done) onChange();
        return done;
    };
    const act = async (action, extra) => {
        if (action === 'withdraw' && !window.confirm('Withdraw this offer? Any link already sent stops working.')) return;
        const done = await run(`${url}/action`, { action, ...extra });
        if (!done) return;
        setLetter(null);
        setSent(action === 'send' ? done : null);
    };

    return (
        <section className="adm-card">
            <h2>Offer</h2>
            <ErrorNote>{error}</ErrorNote>
            {offer && (
                <>
                    <p><Badge value={BADGE[offer.status]} label={offer.expired ? 'Expired without an answer' : LABELS[offer.status]} /></p>
                    <p>{offer.designation} · {offer.branchName} · {offer.currency} {offer.salary.toLocaleString('en')} per month<br />Joining {formatDate(offer.joiningDate)} · valid until {formatDate(offer.validUntil)}</p>
                    <p className="adm-muted">Prepared by {offer.createdByName}{offer.approvedByName ? `, approved by ${offer.approvedByName}` : ''}{offer.respondedAt ? `. Answered by “${offer.responseName}” on ${formatDate(offer.respondedAt, true)}` : ''}</p>
                    {offer.responseNote && <p>“{offer.responseNote}”</p>}
                    <details>
                        <summary>Offer letter</summary>
                        {open ? (
                            <>
                                <textarea aria-label="Offer letter" rows={14} maxLength={10000} value={letter ?? offer.letter} onChange={(e) => setLetter(e.target.value)} />
                                <button type="button" className="adm-btn adm-btn--ghost" disabled={busy || letter === null} onClick={() => act('edit', { letter })}>Save wording</button>
                                <p className="adm-muted">Saving a change asks for approval again.</p>
                            </>
                        ) : <p className="adm-pre">{offer.letter}</p>}
                    </details>
                    {open && (
                        <div className="adm-status-btns">
                            {offer.status === 'pending' && res.canApprove && <button type="button" disabled={busy || letter !== null} onClick={() => act('approve')}>Approve</button>}
                            {offer.status !== 'pending' && <button type="button" disabled={busy || letter !== null} onClick={() => act('send')}>{offer.status === 'sent' ? 'Send a new link' : 'Send to candidate'}</button>}
                            <button type="button" disabled={busy} onClick={() => act('withdraw')}>Withdraw</button>
                        </div>
                    )}
                    {sent && (
                        <Field label="Candidate’s private link" hint={sent.emailed ? 'Also emailed to the candidate. It is shown only now.' : 'No email was sent. Copy this and give it to the candidate; it is shown only now.'}>
                            <input readOnly value={sent.link} onFocus={(e) => e.target.select()} />
                        </Field>
                    )}
                </>
            )}
            {!open && !closed && (
                <form className="adm-form" onSubmit={async (e) => { e.preventDefault(); if (await run(url, form)) { setForm(BLANK); setSent(null); } }}>
                    <div className="adm-grid">
                        <Field label="Designation *"><input required maxLength={120} value={form.designation} onChange={set('designation')} /></Field>
                        <Field label="Branch *"><select required value={form.branch} onChange={set('branch')}><option value="">Choose…</option>{res.branches.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.currency})</option>)}</select></Field>
                        <Field label="Salary per month *" hint="In the branch’s currency."><input required type="number" min="1" step="0.001" value={form.salary} onChange={set('salary')} /></Field>
                        <Field label="Joining date *"><input required type="date" value={form.joiningDate} onChange={set('joiningDate')} /></Field>
                        <Field label="Offer valid until *"><input required type="date" value={form.validUntil} onChange={set('validUntil')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Prepare offer</button></div>
                    {!res.branches.length && <p className="adm-muted">Add a branch first, under Branches.</p>}
                </form>
            )}
            {!offer && closed && <p className="adm-muted">No offer was made through the panel.</p>}
        </section>
    );
};

export default OfferCard;
