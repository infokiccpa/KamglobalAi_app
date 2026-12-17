import { useState } from 'react';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { HR } from './shared';

const LEVELS = [0, 1, 2, 3, 4, 5];

const Skills = () => {
    const { res, error, send } = useSend(`${HR}/skills`);
    const [form, setForm] = useState({ name: '', category: '' });
    const view = res?.data;
    const rate = (employee, skill, level) => send(`${HR}/skills/rate`, { method: 'PUT', body: { employee, skill, level } });
    return (
        <>
            <PageTitle title="Skills" sub="Who is good at what, on a scale of 0 to 5. You rate yourself; a manager or HR adds their own rating." />
            <ErrorNote>{error}</ErrorNote>
            {view?.manage && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/skills`, { body: form })) setForm({ name: '', category: '' }); }}>
                    <h2>Add a skill</h2>
                    <div className="adm-grid">
                        <Field label="Skill *"><input required maxLength={60} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
                        <Field label="Group"><input maxLength={60} value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add skill</button></div>
                </form>
            )}
            {!view ? <Spinner /> : view.skills.length === 0 ? <Empty title="No skills yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">Employee</th>
                                {view.skills.map((s) => (
                                    <th scope="col" key={s._id}>{s.name}<span className="adm-sub">{s.category}</span>{view.manage && <button type="button" className="adm-link" aria-label={`Remove ${s.name}`} onClick={() => window.confirm(`Remove ${s.name} and all its ratings?`) && send(`${HR}/skills/${s._id}`, { method: 'DELETE' })}>×</button>}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {view.rows.map((r) => (
                                <tr key={r._id}>
                                    <td><span className="adm-strong">{r.name}</span><span className="adm-sub">{r.department}</span></td>
                                    {view.skills.map((s) => {
                                        const cell = r.levels[s._id];
                                        const own = r._id === view.ownId;
                                        return (
                                            <td key={s._id}>
                                                {(own || view.manage) ? (
                                                    <select aria-label={`${own ? 'My' : r.name} ${s.name} level`} value={own ? cell.selfLevel : cell.level} onChange={(e) => rate(r._id, s._id, Number(e.target.value))}>
                                                        {LEVELS.map((n) => <option key={n} value={n}>{n}</option>)}
                                                    </select>
                                                ) : cell.level}
                                                <span className="adm-sub">{own ? `Manager: ${cell.level}` : `Self: ${cell.selfLevel}`}</span>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Skills;
