import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Badge, Empty, Field } from '../AdminUi';
import { dateInput, label } from '../crm/shared';
import { showDay } from '../hr/shared';
import { FIN, METHODS, amt, useFinLists, withValue } from './shared';

const claimBadge = (status) => (
    <Badge value={status === 'pending' ? 'pending' : status === 'rejected' || status === 'cancelled' ? 'closed' : 'active'} label={label(status)} />
);

// Claims this person may decide or pay. Used on the finance page and the approvals page.
export const ClaimTable = ({ claims, onChange, onError }) => {
    const { methods } = useFinLists();
    const [paying, setPaying] = useState(null);
    const [pay, setPay] = useState(() => ({ date: dateInput(new Date()), method: METHODS[0], reference: '' }));

    const act = async (task) => {
        onError('');
        try {
            await task();
        } catch (err) {
            onError(err.message);
        }
        onChange();
    };
    const decide = (claim, status) => {
        const note = status === 'rejected' ? window.prompt('Reason for rejecting (the employee sees this):') : '';
        if (note !== null) act(() => adminRequest(`${FIN}/claims/${claim._id}`, { method: 'PATCH', body: { status, note } }));
    };

    return (
        <>
            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead><tr><th scope="col">Employee</th><th scope="col">Expense</th><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                        {claims.map((c) => (
                            <tr key={c._id}>
                                <td className="adm-strong">{c.employee?.name}</td>
                                <td>{c.category}<span className="adm-sub">{c.description}</span></td>
                                <td>{showDay(c.date)}</td>
                                <td>{amt(c.amount, c.currency)}</td>
                                <td>{claimBadge(c.status)}</td>
                                <td className="adm-actions">
                                    {c.hasFile && <button type="button" onClick={() => act(() => downloadFile(`${FIN}/claims/${c._id}/file`, c.originalName))}>Receipt</button>}
                                    {c.canDecide && <button type="button" onClick={() => decide(c, 'approved')}>Approve</button>}
                                    {c.canDecide && <button type="button" className="adm-danger" onClick={() => decide(c, 'rejected')}>Reject</button>}
                                    {c.canPay && <button type="button" onClick={() => setPaying(c)}>Pay</button>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {paying && (
                <form className="adm-form" onSubmit={(e) => { e.preventDefault(); act(() => adminRequest(`${FIN}/claims/${paying._id}/pay`, { body: pay })); setPaying(null); }}>
                    <h3>Reimburse {paying.employee?.name}: {amt(paying.amount, paying.currency)}</h3>
                    <div className="adm-grid">
                        <Field label="Payment date *"><input type="date" required value={pay.date} onChange={(e) => setPay((p) => ({ ...p, date: e.target.value }))} /></Field>
                        <Field label="Method"><select value={pay.method} onChange={(e) => setPay((p) => ({ ...p, method: e.target.value }))}>{withValue(methods, pay.method).map((m) => <option key={m} value={m}>{m}</option>)}</select></Field>
                        <Field label="Reference"><input maxLength={100} value={pay.reference} onChange={(e) => setPay((p) => ({ ...p, reference: e.target.value }))} /></Field>
                    </div>
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn adm-btn--primary">Mark as paid</button>
                        <button type="button" className="adm-btn" onClick={() => setPaying(null)}>Close</button>
                    </div>
                </form>
            )}
        </>
    );
};

export const Claims = () => {
    const { data, error, loading, stale, reload } = useAdminData(`${FIN}/claims`);
    const [actionError, setActionError] = useState('');
    const claims = (data || stale)?.data || [];

    return (
        <>
            <PageTitle title="Expense claims" sub="Employees claim under “My HR”. Nobody approves or pays their own." />
            <ErrorNote>{error || actionError}</ErrorNote>
            {loading && !data && !stale ? <Spinner /> : !claims.length ? <Empty title="No claims yet" /> : <ClaimTable claims={claims} onChange={reload} onError={setActionError} />}
        </>
    );
};

// The signed-in employee's own claims.
export const MyClaims = () => {
    const { categories } = useFinLists();
    const { data, error, stale, reload } = useAdminData(`${FIN}/claims/mine`);
    const view = data || stale;
    const blank = { date: dateInput(new Date()), category: '', description: '', currency: '', amount: '' };
    const [form, setForm] = useState(blank);
    const [file, setFile] = useState(null);
    const [inputKey, setInputKey] = useState(0);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    if (!view) return <ErrorNote>{error}</ErrorNote>;

    const run = async (task) => {
        setActionError('');
        setNotice('');
        try {
            await task();
            reload();
            return true;
        } catch (err) {
            setActionError(err.message);
            return false;
        }
    };

    const submit = async (e) => {
        e.preventDefault();
        const body = new FormData();
        Object.entries({ ...form, currency: form.currency || view.currency }).forEach(([k, v]) => body.append(k, v));
        if (file) body.append('file', file);
        if (await run(() => adminRequest(`${FIN}/claims`, { body }))) {
            setForm(blank);
            setFile(null);
            setInputKey((k) => k + 1);
            setNotice('Claim sent for approval.');
        }
    };

    return (
        <section className="adm-card">
            <h2>Expense claims</h2>
            {view.data.length > 0 && (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Expense</th><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {view.data.map((c) => (
                                <tr key={c._id}>
                                    <td>{c.category}<span className="adm-sub">{c.description}</span></td>
                                    <td>{showDay(c.date)}</td>
                                    <td>{amt(c.amount, c.currency)}</td>
                                    <td>{claimBadge(c.status)}<span className="adm-sub">{c.decisionNote}</span></td>
                                    <td className="adm-actions">
                                        {c.status === 'pending' && <button type="button" className="adm-danger" onClick={() => window.confirm('Cancel this claim?') && run(() => adminRequest(`${FIN}/claims/${c._id}`, { method: 'PATCH', body: { status: 'cancelled' } }))}>Cancel</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <form className="adm-form" onSubmit={submit}>
                <h3>Claim an expense</h3>
                <div className="adm-grid">
                    <Field label="Spent on *"><input type="date" required max={view.today} value={form.date} onChange={set('date')} /></Field>
                    <Field label="Category *">
                        <select required value={form.category} onChange={set('category')}>
                            <option value="">Choose…</option>
                            {(view.categories?.length ? view.categories : categories).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </Field>
                    <Field label="Amount *"><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                    <Field label="Currency">
                        <select value={form.currency || view.currency} onChange={set('currency')}>
                            {[...new Set([view.currency, 'INR', 'KWD', 'USD'])].map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </Field>
                    <Field label="What was it for? *"><input required maxLength={500} value={form.description} onChange={set('description')} /></Field>
                    <Field label="Receipt" hint="PDF, JPG or PNG, up to 5 MB."><input key={inputKey} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0])} /></Field>
                </div>
                <ErrorNote>{actionError}</ErrorNote>
                {notice && <p className="adm-success" role="status">{notice}</p>}
                <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Send claim</button></div>
            </form>
        </section>
    );
};
