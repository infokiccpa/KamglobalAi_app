import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can, useSession } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label } from '../crm/shared';
import { HR } from './shared';

const Give = ({ round, questions, send }) => {
    const [ratings, setRatings] = useState(() => questions.map(() => 0));
    const [text, setText] = useState({ strengths: '', improve: '' });
    return (
        <section className="adm-card adm-form">
            <h2>{round.title}: feedback for {round.employee?.name}</h2>
            <p className="adm-muted">You answer as: {label(round.relation)}. Your name is not stored with your answers, and a group is only shown once at least two people in it have answered.</p>
            {questions.map((q, i) => (
                <Field key={q} label={`${q} *`}>
                    <select required value={ratings[i]} onChange={(e) => setRatings((r) => r.map((v, n) => (n === i ? Number(e.target.value) : v)))}>
                        <option value={0}>Choose…</option>
                        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} {n === 1 ? '(needs a lot of work)' : n === 5 ? '(outstanding)' : ''}</option>)}
                    </select>
                </Field>
            ))}
            <Field label="What do they do well?" full><textarea rows={3} maxLength={1000} value={text.strengths} onChange={(e) => setText((t) => ({ ...t, strengths: e.target.value }))} /></Field>
            <Field label="What could they do better?" full><textarea rows={3} maxLength={1000} value={text.improve} onChange={(e) => setText((t) => ({ ...t, improve: e.target.value }))} /></Field>
            <div className="adm-form-actions"><button type="button" className="adm-btn adm-btn--primary" disabled={ratings.includes(0)} onClick={() => send(`${HR}/feedback/${round._id}/respond`, { body: { ratings, ...text } })}>Send feedback</button></div>
        </section>
    );
};

const Results = ({ title, results }) => (
    <section className="adm-card">
        <h2>{title}</h2>
        <div className="adm-table-wrap">
            <table className="adm-table">
                <thead><tr><th scope="col">Question</th>{results.groups.map((g) => <th scope="col" key={g.relation}>{label(g.relation)} ({g.count})</th>)}</tr></thead>
                <tbody>
                    {results.questions.map((q, i) => <tr key={q}><td>{q}</td>{results.groups.map((g) => <td key={g.relation}>{g.hidden ? 'Too few answers' : g.averages[i]}</td>)}</tr>)}
                </tbody>
            </table>
        </div>
        {results.groups.filter((g) => !g.hidden).map((g) => (
            <div key={g.relation}>
                {g.strengths.length > 0 && <><h3>{label(g.relation)}: does well</h3><ul>{g.strengths.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
                {g.improve.length > 0 && <><h3>{label(g.relation)}: could do better</h3><ul>{g.improve.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
            </div>
        ))}
    </section>
);

const Start = ({ people, send }) => {
    const [form, setForm] = useState({ employee: '', title: '', picked: {} });
    const submit = async (e) => {
        e.preventDefault();
        const raters = Object.entries(form.picked).filter(([, relation]) => relation).map(([employee, relation]) => ({ employee, relation }));
        if (await send(`${HR}/feedback`, { body: { employee: form.employee, title: form.title, raters } })) setForm({ employee: '', title: '', picked: {} });
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Start a feedback round</h2>
            <div className="adm-grid">
                <Field label="About *"><select required value={form.employee} onChange={(e) => setForm((f) => ({ ...f, employee: e.target.value }))}><option value="">Choose…</option>{people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                <Field label="Round name *"><input required maxLength={80} placeholder="For example: Mid-year 2026" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
            </div>
            <fieldset className="fin-rows">
                <legend>Who gives feedback (at least two, with logins)</legend>
                {people.filter((p) => p.login).map((p) => (
                    <div className="fin-row" key={p._id}>
                        <span>{p.name}</span>
                        <select aria-label={`${p.name} gives feedback as`} value={form.picked[p._id] || ''} onChange={(e) => setForm((f) => ({ ...f, picked: { ...f.picked, [p._id]: e.target.value } }))}>
                            <option value="">Not asked</option><option value="manager">Manager</option><option value="peer">Peer</option><option value="report">Reports to them</option><option value="self">Themselves</option>
                        </select>
                    </div>
                ))}
            </fieldset>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Start round</button></div>
        </form>
    );
};

const Feedback = () => {
    const { res, error, send } = useSend(`${HR}/feedback`);
    const people = useAdminData(can(useSession()?.user, 'hrm', 'write') ? `${HR}/org` : null).data?.data || [];
    const view = res?.data;
    return (
        <>
            <PageTitle title="360° feedback" sub="Feedback about a person from their manager, peers and team. Answers are shown only as group averages." />
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    {view.toGive.map((r) => <Give key={r._id} round={r} questions={view.questions} send={send} />)}
                    {view.about.map((r) => <Results key={r._id} title={`About me: ${r.title}`} results={r.results} />)}
                    {view.manage && <Start people={people} send={send} />}
                    {view.handled.map((r) => (
                        <div key={r._id}>
                            <section className="adm-card">
                                <h2>{r.title}: {r.employee?.name} <Badge value={r.status === 'open' ? 'draft' : 'active'} label={label(r.status)} /></h2>
                                <p className="adm-muted">{r.done} of {r.total} have answered.</p>
                                {r.status === 'open' && <button type="button" className="adm-btn" onClick={() => window.confirm('Close the round? Nobody can answer after this, and the person sees the results.') && send(`${HR}/feedback/${r._id}/close`)}>Close and share results</button>}
                            </section>
                            {r.results && <Results title={`Results: ${r.employee?.name}`} results={r.results} />}
                        </div>
                    ))}
                    {!view.toGive.length && !view.about.length && !view.handled.length && !view.manage && <Empty title="Nothing waiting" />}
                </>
            )}
        </>
    );
};

export default Feedback;
