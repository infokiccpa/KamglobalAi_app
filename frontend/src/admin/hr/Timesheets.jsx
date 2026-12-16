import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label, dateInput } from '../crm/shared';
import { FIN } from '../fin/shared';
import { HR, showDay, thisMonth } from './shared';

const InvoiceHours = ({ projects, send }) => {
    const customers = useAdminData(`${FIN}/parties?kind=customer`).data?.data || [];
    const [form, setForm] = useState({ project: '', customer: '', rate: '' });
    const navigate = useNavigate();
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const submit = async (e) => {
        e.preventDefault();
        const res = await send(`${HR}/timesheets/invoice`, { body: form });
        if (res) navigate(`/admin/fin/documents/${res.data._id}`);
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Invoice approved hours</h2>
            <div className="adm-grid">
                <Field label="Project *"><select required value={form.project} onChange={set('project')}><option value="">Choose…</option>{projects.map((p) => <option key={p} value={p}>{p}</option>)}</select></Field>
                <Field label="Customer *"><select required value={form.customer} onChange={set('customer')}><option value="">Choose…</option>{customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
                <Field label="Rate per hour *"><input type="number" min="0" step="any" required value={form.rate} onChange={set('rate')} /></Field>
            </div>
            <div className="adm-form-actions"><button type="submit" className="adm-btn">Make draft invoice</button></div>
        </form>
    );
};

const Timesheets = ({ user }) => {
    const [month, setMonth] = useState(thisMonth);
    const { res, error, send } = useSend(`${HR}/timesheets?month=${month}`);
    const [form, setForm] = useState(() => ({ date: dateInput(new Date()), project: '', hours: '', note: '', billable: true }));
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const approve = can(user, 'hrm', 'approve');
    const rows = res?.data || [];
    const projects = [...new Set(rows.map((r) => r.project))];
    const waiting = [...new Set(rows.filter((r) => r.status === 'approved' && r.billable && !r.invoice).map((r) => r.project))];

    return (
        <>
            <PageTitle title="Timesheets" sub="Hours by project. Approved billable hours can be invoiced." />
            {can(user, 'self') && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/timesheets`, { body: form })) setForm((f) => ({ ...f, hours: '', note: '' })); }}>
                    <h2>Add my hours</h2>
                    <div className="adm-grid">
                        <Field label="Day *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                        <Field label="Project *"><input required maxLength={120} list="ts-projects" value={form.project} onChange={set('project')} /></Field>
                        <Field label="Hours *"><input type="number" min="0.25" max="24" step="0.25" required value={form.hours} onChange={set('hours')} /></Field>
                        <Field label="What was done"><input maxLength={500} value={form.note} onChange={set('note')} /></Field>
                    </div>
                    <datalist id="ts-projects">{projects.map((p) => <option key={p} value={p} />)}</datalist>
                    <label className="crm-check"><input type="checkbox" checked={form.billable} onChange={(e) => setForm((f) => ({ ...f, billable: e.target.checked }))} /> Billable to a customer</label>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add hours</button></div>
                </form>
            )}
            {can(user, 'fin', 'write') && waiting.length > 0 && <InvoiceHours projects={waiting} send={send} />}
            <div className="adm-filters"><input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} /></div>
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : rows.length === 0 ? <Empty title="No hours this month" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Day</th><th scope="col">Who</th><th scope="col">Project</th><th scope="col">Hours</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr key={r._id}>
                                    <td>{showDay(r.date)}</td><td>{r.employee?.name}</td>
                                    <td>{r.project}<span className="adm-sub">{r.note}</span></td>
                                    <td>{r.hours}{!r.billable && <span className="adm-sub">Not billable</span>}</td>
                                    <td><Badge value={r.status === 'approved' ? 'active' : r.status === 'rejected' ? 'closed' : 'draft'} label={r.invoice ? 'Invoiced' : label(r.status)} /></td>
                                    <td className="adm-actions">
                                        {approve && !r.own && r.status === 'pending' && ['approved', 'rejected'].map((status) => (
                                            <button key={status} type="button" onClick={() => send(`${HR}/timesheets/${r._id}`, { method: 'PATCH', body: { status } })}>{status === 'approved' ? 'Approve' : 'Reject'}</button>
                                        ))}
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

export default Timesheets;
