import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { HR, thisMonth } from './shared';

const BLANK = { name: '', branch: '', start: '09:00', end: '18:00', grace: 15, halfDayAfter: 0 };

const Shifts = ({ user }) => {
    const edit = can(user, 'hrm', 'write');
    const meta = useAdminData(`${HR}/meta`).data?.data;
    const shifts = useSend(`${HR}/shifts`);
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const list = shifts.res?.data;

    return (
        <>
            <PageTitle title="Shifts & roster" sub="Day, night and rotating shifts, days off, and what counts as late." />
            <ErrorNote>{shifts.error}</ErrorNote>
            {edit && meta && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await shifts.send(`${HR}/shifts`, { body: { ...form, branch: form.branch || meta.branches[0]?._id } })) setForm(BLANK); }}>
                    <h2>Add a shift</h2>
                    <div className="adm-grid">
                        <Field label="Name *"><input required maxLength={60} value={form.name} onChange={set('name')} /></Field>
                        <Field label="Branch"><select value={form.branch} onChange={set('branch')}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                        <Field label="Starts *"><input type="time" required value={form.start} onChange={set('start')} /></Field>
                        <Field label="Ends *" hint="A night shift ends the next morning."><input type="time" required value={form.end} onChange={set('end')} /></Field>
                        <Field label="On time up to (minutes after start)"><input type="number" min="0" max="240" value={form.grace} onChange={set('grace')} /></Field>
                        <Field label="Half day if later than (minutes)" hint="0 = never. Pay is cut only if the branch cuts pay for absence."><input type="number" min="0" max="600" value={form.halfDayAfter} onChange={set('halfDayAfter')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add shift</button></div>
                </form>
            )}
            {!list ? <Spinner /> : list.length === 0 ? <Empty title="No shifts yet">Without a shift, the branch's start time applies to everyone.</Empty> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Shift</th><th scope="col">Hours</th><th scope="col">Late rules</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {list.map((s) => (
                                <tr key={s._id}>
                                    <td><span className="adm-strong">{s.name}</span><span className="adm-sub">{s.branch?.name}</span></td>
                                    <td>{s.start} – {s.end}</td>
                                    <td>Late after {s.grace} min{s.halfDayAfter ? `, half day after ${s.halfDayAfter} min` : ''}</td>
                                    <td><Badge value={s.active ? 'active' : 'closed'} label={s.active ? 'In use' : 'Switched off'} /></td>
                                    <td className="adm-actions">{edit && <button type="button" onClick={() => shifts.send(`${HR}/shifts/${s._id}`, { method: 'PATCH', body: { active: !s.active } })}>{s.active ? 'Switch off' : 'Switch on'}</button>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {list && <Roster edit={edit} shifts={list.filter((s) => s.active)} branches={meta?.branches || []} />}
        </>
    );
};

const cellText = (value, shifts) => (value === 'off' ? 'Off' : value ? (shifts.find((s) => s._id === value)?.name || '?').slice(0, 3) : '');

const Roster = ({ edit, shifts, branches }) => {
    const [month, setMonth] = useState(thisMonth);
    const [branch, setBranch] = useState('');
    const { res, error, send } = useSend(`${HR}/roster?month=${month}${branch ? `&branch=${branch}` : ''}`);
    const [picked, setPicked] = useState([]);
    const [range, setRange] = useState({ from: '', to: '', shift: 'off' });
    const view = res?.data;
    const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    const apply = async (e) => {
        e.preventDefault();
        const shift = range.shift === 'usual' ? null : range.shift;
        if (await send(`${HR}/roster`, { method: 'PUT', body: { employees: picked, from: range.from, to: range.to || range.from, shift } })) setPicked([]);
    };

    return (
        <section className="adm-card">
            <h2>Roster</h2>
            <p className="adm-muted">Each person works their usual shift. Set a different shift or a day off for the days that differ. A day off here replaces the branch weekend for that person, and a shift on a weekend makes it a working day.</p>
            <div className="adm-filters">
                <Field label="Month"><input type="month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} /></Field>
                <Field label="Branch"><select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All</option>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {edit && (
                <form className="adm-form adm-roster-tool" onSubmit={apply}>
                    <div className="adm-grid">
                        <Field label="From *"><input type="date" required value={range.from} min={`${month}-01`} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} /></Field>
                        <Field label="To" hint="Empty = the same day"><input type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} /></Field>
                        <Field label="Set to">
                            <select value={range.shift} onChange={(e) => setRange((r) => ({ ...r, shift: e.target.value }))}>
                                <option value="off">Day off</option>
                                {shifts.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.start}–{s.end})</option>)}
                                <option value="usual">Back to usual shift</option>
                            </select>
                        </Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary" disabled={!picked.length}>Apply to {picked.length} selected</button></div>
                </form>
            )}
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No employees" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table adm-roster">
                        <thead>
                            <tr>
                                {edit && <th scope="col"><span className="sr-only">Select</span></th>}
                                <th scope="col">Employee</th>
                                {edit && <th scope="col">Usual shift</th>}
                                {view.days.map((d) => <th scope="col" key={d}>{Number(d.slice(8))}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {view.rows.map((r) => (
                                <tr key={r._id}>
                                    {edit && <td><input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.includes(r._id)} onChange={() => toggle(r._id)} /></td>}
                                    <td><span className="adm-strong">{r.name}</span><span className="adm-sub">{r.code}</span></td>
                                    {edit && (
                                        <td>
                                            <select aria-label={`Usual shift of ${r.name}`} value={r.shift} onChange={(e) => send(`${HR}/shifts/assign`, { method: 'PUT', body: { employees: [r._id], shift: e.target.value || null } })}>
                                                <option value="">Branch default</option>
                                                {view.shifts.filter((s) => String(s.branch) === String(r.branch)).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                                            </select>
                                        </td>
                                    )}
                                    {view.days.map((d) => <td key={d} className={r.entries[d] ? 'adm-roster-set' : ''}>{cellText(r.entries[d], view.shifts)}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
};

export default Shifts;
