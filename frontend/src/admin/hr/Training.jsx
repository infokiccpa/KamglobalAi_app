import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { HR, showDay } from './shared';

const BLANK = { title: '', date: '', hours: '', trainer: '', attendees: [] };

const NewTraining = ({ send }) => {
    const people = useAdminData(`${HR}/org`).data?.data || [];
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const toggle = (id) => setForm((f) => ({ ...f, attendees: f.attendees.some((a) => a.employee === id) ? f.attendees.filter((a) => a.employee !== id) : [...f.attendees, { employee: id }] }));
    return (
        <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/training`, { body: form })) setForm(BLANK); }}>
            <h2>Add a training</h2>
            <div className="adm-grid">
                <Field label="Title *"><input required maxLength={200} value={form.title} onChange={set('title')} /></Field>
                <Field label="Date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                <Field label="Hours"><input type="number" min="0" step="0.5" value={form.hours} onChange={set('hours')} /></Field>
                <Field label="Trainer"><input maxLength={120} value={form.trainer} onChange={set('trainer')} /></Field>
            </div>
            <fieldset className="fin-rows">
                <legend>Who is invited</legend>
                <div className="hr-people">
                    {people.map((p) => <label key={p._id} className="crm-check"><input type="checkbox" checked={form.attendees.some((a) => a.employee === p._id)} onChange={() => toggle(p._id)} /> {p.name}</label>)}
                </div>
            </fieldset>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add training</button></div>
        </form>
    );
};

const Training = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/training`);
    const edit = can(user, 'hrm', 'write');
    // Saves the whole attendee list with one person marked.
    const mark = (t, index, attended) => send(`${HR}/training/${t._id}`, {
        method: 'PATCH',
        body: { attendees: t.attendees.map((a, i) => ({ employee: a.employee._id, attended: i === index ? attended : a.attended, certificate: a.certificate })) },
    });
    return (
        <>
            <PageTitle title="Training" sub="Courses, who attended and for how long." />
            {edit && <NewTraining send={send} />}
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : res.data.length === 0 ? <Empty title="No training yet" /> : res.data.map((t) => (
                <section className="adm-card" key={t._id}>
                    <h2>{t.title}</h2>
                    <p className="adm-muted">{showDay(t.date)} · {t.hours} hour(s){t.trainer && ` · ${t.trainer}`}</p>
                    <div className="hr-people">
                        {t.attendees.map((a, i) => (
                            <label key={a.employee._id} className="crm-check">
                                <input type="checkbox" checked={a.attended} disabled={!edit} onChange={(e) => mark(t, i, e.target.checked)} /> {a.employee.name}{a.attended ? ' (attended)' : ''}
                            </label>
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
};

export default Training;
