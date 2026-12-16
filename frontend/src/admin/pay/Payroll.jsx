import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label } from '../crm/shared';
import { thisMonth } from '../hr/shared';
import { amt } from '../fin/shared';

export const PAY = '/api/admin/pay';

const NewRun = ({ send }) => {
    const branches = useAdminData(`${PAY}/setup`).data?.data?.branches || [];
    const [form, setForm] = useState(() => ({ branch: '', month: thisMonth() }));
    const navigate = useNavigate();
    const submit = async (e) => {
        e.preventDefault();
        const res = await send(`${PAY}/runs`, { body: { ...form, branch: form.branch || branches[0]?._id } });
        if (res) navigate(`/admin/pay/runs/${res.data._id}`, { state: { skipped: res.data.skipped } });
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Start a month</h2>
            <div className="adm-grid">
                <Field label="Branch"><select value={form.branch} onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="Month *"><input type="month" required value={form.month} onChange={(e) => setForm((f) => ({ ...f, month: e.target.value }))} /></Field>
            </div>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary">Work out payroll</button>
                <Link className="adm-btn" to="/admin/pay/setup">Salaries and rules</Link>
                <Link className="adm-btn" to="/admin/pay/loans">Loans and advances</Link>
            </div>
        </form>
    );
};

const Payroll = ({ user }) => {
    const { res, error, send } = useSend(`${PAY}/runs`);
    const runs = res?.data;
    return (
        <>
            <PageTitle title="Payroll" sub="Prepared by one person, approved by another. Have your CA check the rules before the first real run." />
            {can(user, 'pay', 'write') && <NewRun send={send} />}
            <ErrorNote>{error}</ErrorNote>
            {!runs ? <Spinner /> : runs.length === 0 ? <Empty title="No payroll yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Month</th><th scope="col">People</th><th scope="col">Gross</th><th scope="col">Net pay</th><th scope="col">Employer cost</th><th scope="col">Status</th></tr></thead>
                        <tbody>
                            {runs.map((r) => (
                                <tr key={r._id}>
                                    <td><Link className="adm-strong" to={`/admin/pay/runs/${r._id}`}>{r.month}</Link><span className="adm-sub">{r.currency}</span></td>
                                    <td>{r.totals.people}</td><td>{amt(r.totals.gross, r.currency)}</td><td>{amt(r.totals.net, r.currency)}</td><td>{amt(r.totals.employer, r.currency)}</td>
                                    <td><Badge value={r.status === 'draft' ? 'draft' : 'active'} label={label(r.status)} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Payroll;
