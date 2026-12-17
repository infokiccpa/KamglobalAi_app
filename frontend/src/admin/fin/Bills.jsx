import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, can, downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Badge, Empty, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import { PaymentForm } from './DocumentView';
import { FIN, amt, useFinMeta, useFinLists } from './shared';

const BillForm = ({ meta, onDone }) => {
    const vendors = useAdminData(`${FIN}/parties?kind=vendor`).data?.data || [];
    const { categories } = useFinLists();
    const blank = () => ({ branch: meta.branches[0]?._id || '', vendor: '', billNo: '', date: dateInput(new Date()), dueDate: '', category: '', currency: meta.branches[0]?.currency || 'INR', amount: '', tax: '', note: '' });
    const [form, setForm] = useState(blank);
    const [file, setFile] = useState(null);
    const [inputKey, setInputKey] = useState(0);
    const [error, setError] = useState('');
    const set = (key) => (e) => {
        const { value } = e.target;
        const branch = key === 'branch' && meta.branches.find((b) => b._id === value);
        setForm((f) => ({ ...f, [key]: value, ...(branch ? { currency: branch.currency } : {}) }));
    };

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        const body = new FormData();
        Object.entries(form).forEach(([k, v]) => body.append(k, v));
        if (file) body.append('file', file);
        try {
            await adminRequest(`${FIN}/bills`, { body });
            setForm(blank());
            setFile(null);
            setInputKey((k) => k + 1);
            onDone();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Enter a vendor bill</h2>
            <div className="adm-grid">
                <Field label="Branch *"><select required value={form.branch} onChange={set('branch')}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="Vendor *">
                    <select required value={form.vendor} onChange={set('vendor')}>
                        <option value="">Choose…</option>
                        {vendors.map((v) => <option key={v._id} value={v._id}>{v.name}</option>)}
                    </select>
                </Field>
                <Field label="Bill number *"><input required maxLength={60} value={form.billNo} onChange={set('billNo')} /></Field>
                <Field label="Category"><input maxLength={60} list="fin-categories" value={form.category} onChange={set('category')} /></Field>
                <Field label="Bill date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                <Field label="Due date"><input type="date" value={form.dueDate} onChange={set('dueDate')} /></Field>
                <Field label="Currency"><select value={form.currency} onChange={set('currency')}>{meta.currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
                <Field label="Amount before tax *"><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                <Field label="Tax"><input type="number" min="0" step="any" value={form.tax} onChange={set('tax')} /></Field>
                <Field label="Bill copy" hint="PDF, JPG or PNG, up to 5 MB."><input key={inputKey} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0])} /></Field>
                <Field label="Project" hint="Optional. Used for profit per project."><input maxLength={80} value={form.project ?? ''} onChange={set('project')} /></Field>
                <Field label="Note" full><input maxLength={500} value={form.note} onChange={set('note')} /></Field>
            </div>
            <datalist id="fin-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save bill</button></div>
        </form>
    );
};

const Bills = ({ user }) => {
    const meta = useFinMeta();
    const { data, error, loading, stale, reload } = useAdminData(`${FIN}/bills`);
    const [paying, setPaying] = useState('');
    const [actionError, setActionError] = useState('');
    const bills = (data || stale)?.data || [];
    const edit = can(user, 'fin', 'write');
    const target = bills.find((b) => b._id === paying);

    const debit = (bill) => {
        const amount = window.prompt(`Amount the vendor credits you, before tax (${bill.currency}). It reduces what you owe on bill ${bill.billNo}:`);
        if (!amount) return;
        const tax = window.prompt('Tax on it, if any:', '0') || '0';
        act(() => adminRequest(`${FIN}/bills/${bill._id}/debit-note`, { body: { date: dateInput(new Date()), amount, tax } }));
    };

    const act = async (task) => {
        setActionError('');
        try {
            await task();
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    return (
        <>
            <PageTitle title="Vendor bills" sub="What you owe, and what has been paid." />
            <ErrorNote>{error || actionError}</ErrorNote>
            {loading && !data && !stale ? <Spinner /> : !bills.length ? <Empty title="No bills yet">Add the vendor first under “Customers & vendors”.</Empty> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Vendor</th><th scope="col">Bill</th><th scope="col">Due</th><th scope="col">Total</th><th scope="col">Outstanding</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {bills.map((b) => (
                                <tr key={b._id}>
                                    <td className="adm-strong">{b.vendor?.name}</td>
                                    <td>{b.billNo}<span className="adm-sub">{showDay(b.date)}</span></td>
                                    <td>{showDay(b.dueDate)}</td>
                                    <td>{amt(b.total, b.currency)}</td>
                                    <td>{b.outstanding ? amt(b.outstanding, b.currency) : '–'}</td>
                                    <td><Badge value={b.status === 'cancelled' ? 'closed' : b.approval === 'pending' || b.outstanding ? 'pending' : 'active'} label={b.status === 'cancelled' ? (b.approval === 'rejected' ? 'Rejected' : 'Cancelled') : b.approval === 'pending' ? 'Waiting for approval' : b.debitFor ? 'Debit note' : b.outstanding ? 'Unpaid' : 'Paid'} /></td>
                                    <td className="adm-actions">
                                        {b.hasFile && <button type="button" onClick={() => act(() => downloadFile(`${FIN}/bills/${b._id}/file`, b.originalName))}>Copy</button>}
                                        {edit && b.outstanding > 0 && b.approval === 'approved' && <button type="button" onClick={() => setPaying(b._id)}>Pay</button>}
                                        {can(user, 'fin', 'approve') && b.approval === 'pending' && <button type="button" onClick={() => act(() => adminRequest(`${FIN}/bills/${b._id}/approval`, { body: { decision: 'approve' } }))}>Approve</button>}
                                        {can(user, 'fin', 'approve') && b.approval === 'pending' && <button type="button" className="adm-danger" onClick={() => window.confirm('Reject this bill?') && act(() => adminRequest(`${FIN}/bills/${b._id}/approval`, { body: { decision: 'reject' } }))}>Reject</button>}
                                        {edit && b.status === 'open' && !b.debitFor && b.total > 0 && b.outstanding > 0 && <button type="button" onClick={() => debit(b)}>Debit note</button>}
                                        {can(user, 'fin', 'approve') && b.status === 'open' && !b.paid && <button type="button" className="adm-danger" onClick={() => window.confirm('Cancel this bill?') && act(() => adminRequest(`${FIN}/bills/${b._id}/cancel`, { method: 'POST' }))}>Cancel</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {target?.outstanding > 0 && (
                <section className="adm-card">
                    <h2>Payment of {target.vendor?.name} bill {target.billNo}</h2>
                    <PaymentForm
                        key={`${target._id}-${target.outstanding}`}
                        due={target.outstanding}
                        currency={target.currency}
                        tdsLabel="TDS you deduct from the vendor"
                        onSave={(body) => act(async () => { await adminRequest(`${FIN}/bills/${target._id}/payments`, { body }); setPaying(''); })}
                    />
                </section>
            )}
            {edit && meta && <BillForm meta={meta} onDone={reload} />}
        </>
    );
};

export default Bills;
