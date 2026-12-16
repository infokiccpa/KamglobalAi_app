import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { formatDate } from '../format';

const URL_BASE = '/api/admin/requisitions';
const BLANK = { title: '', department: '', location: '', vacancies: 1, experience: '', reason: '' };
const BADGE = { pending: ['pending', 'Waiting'], approved: ['hired', 'Approved'], rejected: ['rejected', 'Not approved'] };

const Requisitions = () => {
    const { res, error, send } = useSend(URL_BASE);
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const decide = (item, approve) => {
        const note = window.prompt(approve ? 'Approve and open a draft job. Any note?' : 'Why is this not approved?', '');
        if (note !== null) send(`${URL_BASE}/${item._id}/decide`, { body: { approve, note } });
    };

    return (
        <>
            <PageTitle title="Hiring requests" sub="Ask for people; an approved request opens a draft job." />
            <ErrorNote>{error}</ErrorNote>
            <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(URL_BASE, { body: form })) setForm(BLANK); }}>
                <h2>New request</h2>
                <div className="adm-grid">
                    <Field label="Role *"><input required maxLength={120} value={form.title} onChange={set('title')} /></Field>
                    <Field label="Department"><input maxLength={60} value={form.department} onChange={set('department')} /></Field>
                    <Field label="Location *"><input required maxLength={120} value={form.location} onChange={set('location')} /></Field>
                    <Field label="How many *"><input required type="number" min="1" max="100" value={form.vacancies} onChange={set('vacancies')} /></Field>
                    <Field label="Experience"><input maxLength={120} value={form.experience} onChange={set('experience')} /></Field>
                    <Field label="Why is it needed? *" full><textarea required rows={3} maxLength={2000} value={form.reason} onChange={set('reason')} /></Field>
                </div>
                <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Send request</button></div>
            </form>
            {!res && <Spinner />}
            {res && !res.data.length && <Empty title="No requests yet" />}
            {res?.data.map((item) => (
                <section className="adm-card" key={item._id}>
                    <h2>{item.title} × {item.vacancies}</h2>
                    <p><Badge value={BADGE[item.status][0]} label={BADGE[item.status][1]} /></p>
                    <p className="adm-muted">{[item.department, item.location, item.experience].filter(Boolean).join(' · ')}</p>
                    <p>{item.reason}</p>
                    <p className="adm-muted">Asked by {item.byName}, {formatDate(item.createdAt)}{item.decidedByName ? `. Decided by ${item.decidedByName}${item.decisionNote ? `: ${item.decisionNote}` : ''}` : ''}</p>
                    {item.job && <p><Link to={`/admin/jobs/${item.job}`}>Open the draft job</Link></p>}
                    {item.canDecide && (
                        <div className="adm-status-btns">
                            <button type="button" onClick={() => decide(item, true)}>Approve</button>
                            <button type="button" onClick={() => decide(item, false)}>Do not approve</button>
                        </div>
                    )}
                </section>
            ))}
        </>
    );
};

export default Requisitions;
