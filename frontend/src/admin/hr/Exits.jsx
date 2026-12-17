import { useState } from 'react';
import { Link } from '../router';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import RowList from '../fin/RowList';
import { amt } from '../fin/shared';
import { HR, showDay } from './shared';

const Exit = ({ exit, edit, send }) => {
    const [lines, setLines] = useState(() => exit.settlement);
    const open = exit.status === 'open' && edit;
    const update = (body) => send(`${HR}/exits/${exit._id}`, { method: 'PATCH', body });

    return (
        <section className="adm-card adm-form">
            <h2><Link to={`/admin/hr/employees/${exit.employee?._id}`}>{exit.employee?.name}</Link> <Badge value={exit.status === 'open' ? 'draft' : 'closed'} label={exit.status === 'open' ? 'In progress' : 'Closed'} /></h2>
            <p className="adm-muted">Resigned {showDay(exit.resignedOn)} · last day {showDay(exit.lastDay)}{exit.reason && ` · ${exit.reason}`}</p>
            <h3>Clearance</h3>
            {exit.clearance.map((c, i) => (
                <label key={c._id} className="crm-check">
                    <input type="checkbox" checked={c.done} disabled={!open} onChange={(e) => update({ clearance: exit.clearance.map((x, n) => (n === i ? { ...x, done: e.target.checked } : x)) })} /> {c.text}
                </label>
            ))}
            {open ? (
                <RowList title="Final settlement" hint="Check every figure. Enter recoveries as negative amounts." columns={[['name', 'Line', { maxLength: 80 }], ['amount', 'Amount', { type: 'number', step: 'any', required: true }]]} rows={lines} onChange={setLines} addLabel="Add line" />
            ) : (
                <dl className="fin-totals">{exit.settlement.map((l) => <div key={l.name}><dt>{l.name}</dt><dd>{amt(l.amount, exit.currency)}</dd></div>)}</dl>
            )}
            <p className="fin-grand">Settlement total: {amt(exit.total, exit.currency)}</p>
            {exit.status === 'closed' && edit && exit.total > 0 && (
                <div className="adm-filters">
                    <label>Settlement paid on <input type="date" defaultValue={exit.paidOn || ''} onBlur={(e) => e.target.value !== (exit.paidOn || '') && update({ paidOn: e.target.value })} /></label>
                </div>
            )}
            {open && (
                <div className="adm-form-actions">
                    <button type="button" className="adm-btn" onClick={() => update({ settlement: lines })}>Save settlement</button>
                    <button type="button" className="adm-btn adm-btn--primary" onClick={() => window.confirm(`Close the exit of ${exit.employee?.name}? They are marked as left.`) && update({ settlement: lines, close: true })}>Close exit</button>
                </div>
            )}
        </section>
    );
};

const Exits = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/exits`);
    const people = useAdminData(`${HR}/org`).data?.data || [];
    const [form, setForm] = useState({ employee: '', resignedOn: '', lastDay: '', reason: '' });
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const edit = can(user, 'hrm', 'write') && can(user, 'hrm', 'sensitive');

    return (
        <>
            <PageTitle title="Exits" sub="Notice, clearance and final settlement." />
            {edit && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/exits`, { body: form })) setForm({ employee: '', resignedOn: '', lastDay: '', reason: '' }); }}>
                    <h2>Start an exit</h2>
                    <div className="adm-grid">
                        <Field label="Employee *"><select required value={form.employee} onChange={set('employee')}><option value="">Choose…</option>{people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                        <Field label="Resigned on *"><input type="date" required value={form.resignedOn} onChange={set('resignedOn')} /></Field>
                        <Field label="Last working day *"><input type="date" required value={form.lastDay} onChange={set('lastDay')} /></Field>
                        <Field label="Reason"><input maxLength={500} value={form.reason} onChange={set('reason')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Start exit</button></div>
                </form>
            )}
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : res.data.length === 0 ? <Empty title="No exits" /> : res.data.map((x) => <Exit key={`${x._id}-${x.status}`} exit={x} edit={edit} send={send} />)}
        </>
    );
};

export default Exits;
