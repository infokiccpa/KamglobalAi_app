import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can, useSession } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label, dateInput } from '../crm/shared';
import { HR, showDay } from './shared';

const KINDS = ['verbal', 'written', 'final', 'suspension', 'other'];

const Warnings = () => {
    const { res, error, send } = useSend(`${HR}/warnings`);
    const people = useAdminData(can(useSession()?.user, 'hrm', 'sensitive') ? `${HR}/org` : null).data?.data || [];
    const [form, setForm] = useState(() => ({ employee: '', date: dateInput(new Date()), kind: 'written', subject: '', details: '' }));
    const view = res?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const reply = (row) => {
        const text = window.prompt('Your reply (it stays on the record):', row.employeeReply || '');
        if (text !== null) send(`${HR}/warnings/${row._id}`, { method: 'PATCH', body: { reply: text } });
    };
    return (
        <>
            <PageTitle title="Warnings & records" sub="Warnings and disciplinary records. Only HR and the employee concerned can see them." />
            <ErrorNote>{error}</ErrorNote>
            {view?.manage && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/warnings`, { body: form })) setForm((f) => ({ ...f, subject: '', details: '' })); }}>
                    <h2>Add a record</h2>
                    <div className="adm-grid">
                        <Field label="Employee *"><select required value={form.employee} onChange={set('employee')}><option value="">Choose…</option>{people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                        <Field label="Date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                        <Field label="Kind"><select value={form.kind} onChange={set('kind')}>{KINDS.map((k) => <option key={k} value={k}>{label(k)}</option>)}</select></Field>
                        <Field label="About *"><input required maxLength={160} value={form.subject} onChange={set('subject')} /></Field>
                        <Field label="Details" full><textarea rows={4} maxLength={3000} value={form.details} onChange={set('details')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add record</button></div>
                </form>
            )}
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No records" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Employee</th><th scope="col">Date</th><th scope="col">Record</th><th scope="col">Seen</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {view.rows.map((r) => (
                                <tr key={r._id}>
                                    <td className="adm-strong">{r.employee?.name}</td>
                                    <td>{showDay(r.date)}</td>
                                    <td><Badge value={r.kind === 'verbal' ? 'draft' : 'closed'} label={label(r.kind)} /> {r.subject}<span className="adm-sub">{r.details}</span>{r.employeeReply && <span className="adm-sub">Reply: {r.employeeReply}</span>}</td>
                                    <td>{r.seenOn ? showDay(r.seenOn) : 'Not yet'}</td>
                                    <td className="adm-actions">
                                        {r.mine && <button type="button" onClick={() => reply(r)}>{r.employeeReply ? 'Change reply' : 'Reply'}</button>}
                                        {view.manage && <button type="button" className="adm-danger" onClick={() => window.confirm('Delete this record?') && send(`${HR}/warnings/${r._id}`, { method: 'DELETE' })}>Delete</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Warnings;
