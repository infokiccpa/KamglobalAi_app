import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay, thisMonth } from '../hr/shared';
import { amt } from '../fin/shared';
import { PAY } from './Payroll';

const today = () => dateInput(new Date());

const NewLoan = ({ employees, send }) => {
    const blank = () => ({ employee: '', date: today(), amount: '', instalment: '', startMonth: thisMonth(), note: '' });
    const [form, setForm] = useState(blank);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${PAY}/loans`, { body: form })) setForm(blank());
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Record a loan or salary advance</h2>
            <p className="adm-muted">The instalment is taken from pay every month until the balance is zero. Amounts are in the branch’s currency.</p>
            <div className="adm-grid">
                <Field label="Employee *">
                    <select required value={form.employee} onChange={set('employee')}>
                        <option value="">Choose…</option>
                        {employees.map((e) => <option key={e._id} value={e._id}>{e.name} ({e.code})</option>)}
                    </select>
                </Field>
                <Field label="Date paid out *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                <Field label="Amount *"><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                <Field label="Monthly instalment *"><input type="number" min="0" step="any" required value={form.instalment} onChange={set('instalment')} /></Field>
                <Field label="Recovery starts *"><input type="month" required value={form.startMonth} onChange={set('startMonth')} /></Field>
                <Field label="Note"><input maxLength={300} value={form.note} onChange={set('note')} /></Field>
            </div>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save loan</button></div>
        </form>
    );
};

const Repay = ({ loan, send, onClose }) => {
    const [form, setForm] = useState({ date: today(), amount: loan.balance });
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${PAY}/loans/${loan._id}/repay`, { body: form })) onClose();
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Repayment from {loan.employee?.name} outside payroll</h2>
            <div className="adm-grid">
                <Field label="Date *"><input type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} /></Field>
                <Field label={`Amount (${loan.currency}) *`}><input type="number" min="0" step="any" required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
            </div>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary">Record repayment</button>
                <button type="button" className="adm-btn" onClick={onClose}>Close</button>
            </div>
        </form>
    );
};

const Loans = ({ user }) => {
    const { res, error, send } = useSend(`${PAY}/loans`);
    const [paying, setPaying] = useState('');
    const edit = can(user, 'pay', 'write');
    const loans = res?.data || [];
    const chosen = loans.find((l) => l._id === paying);

    return (
        <>
            <p><Link to="/admin/pay">← Payroll</Link></p>
            <PageTitle title="Loans and advances" sub="Recovered from pay when a month’s payroll is approved." />
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : !loans.length ? <Empty title="No loans yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Employee</th><th scope="col">Paid out</th><th scope="col">Amount</th><th scope="col">Instalment</th><th scope="col">Balance</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {loans.map((l) => (
                                <tr key={l._id}>
                                    <td><span className="adm-strong">{l.employee?.name}</span><span className="adm-sub">{l.note || l.employee?.code}</span></td>
                                    <td>{showDay(l.date)}</td>
                                    <td>{amt(l.amount, l.currency)}</td>
                                    <td>{amt(l.instalment, l.currency)}<span className="adm-sub">from {l.startMonth}</span></td>
                                    <td>{l.balance ? amt(l.balance, l.currency) : 'Cleared'}</td>
                                    <td className="adm-actions">{edit && l.balance > 0 && <button type="button" onClick={() => setPaying(l._id)}>Repay</button>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {chosen && <Repay key={`${chosen._id}-${chosen.balance}`} loan={chosen} send={send} onClose={() => setPaying('')} />}
            {edit && res && <NewLoan employees={res.employees} send={send} />}
        </>
    );
};

export default Loans;
