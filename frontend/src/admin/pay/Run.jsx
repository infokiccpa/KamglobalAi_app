import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSend } from '../useSend';
import { can, downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Field } from '../AdminUi';
import { label, dateInput } from '../crm/shared';
import { amt } from '../fin/shared';
import RowList from '../fin/RowList';
import { LINE_COLUMNS } from './columns';
import { PAY } from './Payroll';

const list = (lines, currency) => lines.map((l) => <span key={l.name} className="adm-sub">{l.name}: {amt(l.amount, currency)}</span>);

const Run = ({ user }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const skipped = useLocation().state?.skipped || [];
    const { res, error, send } = useSend(`${PAY}/runs/${id}`);
    const [editing, setEditing] = useState(null);
    const [paidOn, setPaidOn] = useState(() => dateInput(new Date()));
    const [fileError, setFileError] = useState('');
    const run = res?.data?._id === id ? res.data : null;
    if (!run) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;

    const draft = run.status === 'draft';
    const edit = can(user, 'pay', 'write') && draft;
    const approve = can(user, 'pay', 'approve');
    const download = (kind, name) => downloadFile(`${PAY}/runs/${id}/${kind}`, name).catch((err) => setFileError(err.message));

    return (
        <>
            <p><Link to="/admin/pay">← All payroll</Link></p>
            <PageTitle title={`Payroll ${run.month}`} sub={`${label(run.status)} · ${run.totals.people} people · net ${amt(run.totals.net, run.currency)}`} />
            {skipped.length > 0 && <p className="adm-error" role="alert">Left out because no salary is set up: {skipped.join(', ')}</p>}
            <div className="fin-actions">
                {edit && <button type="button" className="adm-btn" onClick={() => send(`${PAY}/runs/${id}/recalculate`)}>Work out again</button>}
                {draft && approve && <button type="button" className="adm-btn adm-btn--primary" onClick={() => window.confirm('Approve this payroll? It can no longer be changed.') && send(`${PAY}/runs/${id}/approve`)}>Approve</button>}
                {edit && <button type="button" className="adm-btn" onClick={async () => window.confirm('Delete this draft?') && (await send(`${PAY}/runs/${id}`, { method: 'DELETE' })) && navigate('/admin/pay')}>Delete draft</button>}
                <button type="button" className="adm-btn" onClick={() => download('register', `payroll-${run.month}.csv`)}>Register (CSV)</button>
                {!draft && approve && <button type="button" className="adm-btn" onClick={() => download('bank', `bank-${run.month}.csv`)}>Bank file (CSV)</button>}
            </div>
            {run.status === 'approved' && approve && (
                <form className="adm-card adm-form adm-narrow" onSubmit={(e) => { e.preventDefault(); send(`${PAY}/runs/${id}/paid`, { body: { date: paidOn } }); }}>
                    <Field label="Salaries paid on *"><input type="date" required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /></Field>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Mark as paid</button></div>
                </form>
            )}
            <ErrorNote>{error || fileError}</ErrorNote>
            {editing && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${PAY}/runs/${id}/extras/${editing.employee}`, { method: 'PUT', body: { extras: editing.extras } })) setEditing(null); }}>
                    <h2>One-off lines for {editing.name}</h2>
                    <RowList title="This month only" hint="A bonus, or an advance being recovered." columns={LINE_COLUMNS} rows={editing.extras} onChange={(extras) => setEditing((x) => ({ ...x, extras }))} addLabel="Add line" />
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn adm-btn--primary">Save lines</button>
                        <button type="button" className="adm-btn" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                </form>
            )}
            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead><tr><th scope="col">Employee</th><th scope="col">Paid days</th><th scope="col">Earnings</th><th scope="col">Deductions</th><th scope="col">Net pay</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                        {run.items.map((i) => (
                            <tr key={i.employee}>
                                <td><span className="adm-strong">{i.name}</span><span className="adm-sub">{i.code}</span></td>
                                <td>{i.days} of {i.of}{i.unpaidDays > 0 && <span className="adm-sub">{i.unpaidDays} unpaid</span>}</td>
                                <td>{amt(i.gross, run.currency)}{list(i.earnings, run.currency)}</td>
                                <td>{amt(i.totalDeductions, run.currency)}{list(i.deductions, run.currency)}</td>
                                <td className="adm-strong">{amt(i.net, run.currency)}</td>
                                <td className="adm-actions">{edit && <button type="button" onClick={() => setEditing({ employee: i.employee, name: i.name, extras: i.extras })}>One-off lines</button>}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
};

export default Run;
