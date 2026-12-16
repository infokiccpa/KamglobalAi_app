import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { can, downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import { FIN, amt, useFinMeta } from './shared';

const REGISTERS = { sales: 'Sales register', receipts: 'Money received', purchases: 'Purchase register', payments: 'Money paid', expenses: 'Expense claims' };

const Registers = () => {
    const meta = useFinMeta();
    const [from, setFrom] = useState(() => `${dateInput(new Date()).slice(0, 8)}01`);
    const [to, setTo] = useState(() => dateInput(new Date()));
    const [branch, setBranch] = useState('');
    const [error, setError] = useState('');

    const download = async (name) => {
        setError('');
        try {
            await downloadFile(`${FIN}/reports/${name}?from=${from}&to=${to}&branch=${branch}`, `${name}.csv`);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="adm-card adm-form">
            <h2>Registers for your CA</h2>
            <div className="adm-grid">
                <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
                <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
                <Field label="Branch">
                    <select value={branch} onChange={(e) => setBranch(e.target.value)}>
                        <option value="">All branches</option>
                        {meta?.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                    </select>
                </Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions">
                {Object.entries(REGISTERS).map(([name, title]) => <button key={name} type="button" className="adm-btn" onClick={() => download(name)}>{title}</button>)}
            </div>
        </section>
    );
};

const Overview = ({ user }) => {
    const { data, error, loading } = useAdminData(`${FIN}/overview`);
    const view = data?.data;

    return (
        <>
            <PageTitle title="Finance overview" sub="Each currency is totalled on its own." />
            <ErrorNote>{error}</ErrorNote>
            {loading ? <Spinner /> : view && !view.currencies.length ? <Empty title="Nothing to show yet">Totals appear once invoices, bills or claims are entered.</Empty> : view?.currencies.map((c) => (
                <section className="adm-card" key={c.currency}>
                    <h2>{c.currency}</h2>
                    <ul className="hr-stats">
                        <li><strong>{amt(c.invoicedThisMonth, c.currency)}</strong><span>Invoiced this month</span><small>before tax</small></li>
                        <li><strong>{amt(c.receivable, c.currency)}</strong><span>To receive</span></li>
                        <li><strong>{amt(c.payable, c.currency)}</strong><span>To pay vendors</span></li>
                        <li><strong>{amt(c.claimsToPay, c.currency)}</strong><span>Expenses to reimburse</span><small>{amt(c.claimsWaiting, c.currency)} awaiting approval</small></li>
                    </ul>
                    <h3>Age of money to receive</h3>
                    <dl className="hr-facts">
                        {view.buckets.map((name, i) => <div key={name}><dt>{name}</dt><dd>{amt(c.ageing[i], c.currency)}</dd></div>)}
                    </dl>
                </section>
            ))}
            {view?.overdue.length > 0 && (
                <section className="adm-card">
                    <h2>Overdue invoices</h2>
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead><tr><th scope="col">Invoice</th><th scope="col">Customer</th><th scope="col">Due</th><th scope="col">Outstanding</th></tr></thead>
                            <tbody>
                                {view.overdue.map((d) => (
                                    <tr key={d._id}>
                                        <td><Link className="adm-strong" to={`/admin/fin/documents/${d._id}`}>{d.number}</Link></td>
                                        <td>{d.customer}</td>
                                        <td className="crm-overdue">{showDay(d.dueDate)}</td>
                                        <td>{amt(d.outstanding, d.currency)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
            {can(user, 'fin', 'export') && <Registers />}
        </>
    );
};

export default Overview;
