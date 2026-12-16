import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { ErrorNote, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import { FIN } from './shared';

// Entered by hand: the rate your CA wants used.
const Rates = ({ user, meta }) => {
    const { data, error, stale, reload } = useAdminData(`${FIN}/rates`);
    const [form, setForm] = useState(() => ({ from: 'USD', to: meta.branches[0]?.currency || 'INR', date: dateInput(new Date()), rate: '' }));
    const [actionError, setActionError] = useState('');
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const rates = (data || stale)?.data || [];
    const bases = [...new Set(meta.branches.map((b) => b.currency))];

    const submit = async (e) => {
        e.preventDefault();
        setActionError('');
        try {
            await adminRequest(`${FIN}/rates`, { body: form });
            setForm((f) => ({ ...f, rate: '' }));
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Exchange rates</h2>
            <p className="adm-muted">Used to show foreign invoices in the branch currency. The latest rate up to the document date applies.</p>
            {can(user, 'fin', 'approve') && (
                <>
                    <div className="adm-grid">
                        <Field label="One unit of"><select value={form.from} onChange={set('from')}>{meta.currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
                        <Field label="Is worth, in"><select value={form.to} onChange={set('to')}>{bases.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
                        <Field label="Rate *"><input type="number" min="0.000001" step="any" required value={form.rate} onChange={set('rate')} /></Field>
                        <Field label="From date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save rate</button></div>
                </>
            )}
            <ErrorNote>{error || actionError}</ErrorNote>
            {rates.length > 0 && (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">From date</th><th scope="col">Rate</th></tr></thead>
                        <tbody>{rates.map((r) => <tr key={r._id}><td>{showDay(r.date)}</td><td>1 {r.from} = {r.rate} {r.to}</td></tr>)}</tbody>
                    </table>
                </div>
            )}
        </form>
    );
};

export default Rates;
