import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { ErrorNote, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import { FIN, amt } from './shared';

const EVERY = { month: 'Every month', quarter: 'Every 3 months', year: 'Every year' };

// Shown on an issued invoice.
export const RepeatForm = ({ id, onSaved }) => {
    const [form, setForm] = useState({ every: 'month', nextDate: '' });
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            await adminRequest(`${FIN}/documents/${id}/repeat`, { body: form });
            setDone(true);
            onSaved();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form fin-noprint" onSubmit={submit}>
            <h2>Repeat this invoice</h2>
            <p className="adm-muted">A draft copy is made on each date. Someone still checks and issues it.</p>
            <div className="adm-grid">
                <Field label="How often"><select value={form.every} onChange={set('every')}>{Object.entries(EVERY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                <Field label="Next draft on *"><input type="date" required min={dateInput(new Date())} value={form.nextDate} onChange={set('nextDate')} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {done && <p className="adm-success" role="status">This invoice now repeats. It is listed under Quotes & invoices.</p>}
            <div className="adm-form-actions"><button type="submit" className="adm-btn">Start repeating</button></div>
        </form>
    );
};

// The list of what repeats, on the documents page. Nothing is drawn when there is none.
export const RepeatingList = ({ user }) => {
    const { data, error, stale, reload } = useAdminData(`${FIN}/recurring`);
    const [actionError, setActionError] = useState('');
    const plans = ((data || stale)?.data || []).filter((p) => p.active);
    if (!plans.length) return <ErrorNote>{error}</ErrorNote>;

    const stop = async (plan) => {
        if (!window.confirm(`Stop repeating ${plan.source?.number}?`)) return;
        setActionError('');
        try {
            await adminRequest(`${FIN}/recurring/${plan._id}/stop`, { method: 'POST' });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    return (
        <section className="adm-card">
            <h2>Repeating invoices</h2>
            <ErrorNote>{actionError}</ErrorNote>
            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead><tr><th scope="col">Copy of</th><th scope="col">Customer</th><th scope="col">Amount</th><th scope="col">How often</th><th scope="col">Next draft</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                        {plans.map((p) => (
                            <tr key={p._id}>
                                <td>{p.source && <Link to={`/admin/fin/documents/${p.source._id}`}>{p.source.number}</Link>}</td>
                                <td>{p.source?.customer}</td>
                                <td>{p.source && amt(p.source.total, p.source.currency)}</td>
                                <td>{EVERY[p.every]}</td>
                                <td>{showDay(p.nextDate)}</td>
                                <td className="adm-actions">{can(user, 'fin', 'write') && <button type="button" className="adm-danger" onClick={() => stop(p)}>Stop</button>}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
};
