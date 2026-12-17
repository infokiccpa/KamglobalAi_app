import { useState } from 'react';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import { FIN, METHODS, amt, useFinMeta, useFinLists, withValue } from './shared';

const today = () => dateInput(new Date());

const NewAdvance = ({ meta, parties, send }) => {
    const { methods } = useFinLists();
    const blank = () => ({ branch: meta.branches[0]?._id || '', party: '', date: today(), amount: '', currency: meta.branches[0]?.currency || 'INR', tds: '', method: METHODS[0], reference: '' });
    const [form, setForm] = useState(blank);
    const set = (key) => (e) => {
        const { value } = e.target;
        const branch = key === 'branch' && meta.branches.find((b) => b._id === value);
        setForm((f) => ({ ...f, [key]: value, ...(branch ? { currency: branch.currency } : {}) }));
    };
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${FIN}/advances`, { body: form })) setForm(blank());
    };
    const group = (kind, title) => (
        <optgroup label={title}>{parties.filter((p) => p.kind === kind).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</optgroup>
    );

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Record an advance</h2>
            <p className="adm-muted">From a customer: money received before the invoice. To a vendor: money paid before the bill.</p>
            <div className="adm-grid">
                <Field label="Branch *"><select required value={form.branch} onChange={set('branch')}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="From / to *">
                    <select required value={form.party} onChange={set('party')}>
                        <option value="">Choose…</option>
                        {group('customer', 'Customers (money in)')}
                        {group('vendor', 'Vendors (money out)')}
                    </select>
                </Field>
                <Field label="Date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                <Field label="Currency"><select value={form.currency} onChange={set('currency')}>{meta.currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
                <Field label="Money moved *"><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                <Field label="TDS held back" hint="Leave empty if none."><input type="number" min="0" step="any" value={form.tds} onChange={set('tds')} /></Field>
                <Field label="Method"><select value={form.method} onChange={set('method')}>{withValue(methods, form.method).map((m) => <option key={m} value={m}>{m}</option>)}</select></Field>
                <Field label="Reference"><input maxLength={100} value={form.reference} onChange={set('reference')} /></Field>
            </div>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Record advance</button></div>
        </form>
    );
};

const SetOff = ({ advance, targets, send, onClose }) => {
    const [form, setForm] = useState({ target: '', amount: '', date: today() });
    const choose = (e) => {
        const found = targets.find((t) => t._id === e.target.value);
        setForm((f) => ({ ...f, target: e.target.value, amount: found ? Math.min(found.due, advance.balance) : '' }));
    };
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${FIN}/advances/${advance._id}/apply`, { body: form })) onClose();
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Set off the advance of {advance.party?.name}</h2>
            <p className="adm-muted">{amt(advance.balance, advance.currency)} is left.</p>
            {!targets.length ? <p>There is no open invoice or bill of this party in the same branch and currency yet.</p> : (
                <div className="adm-grid">
                    <Field label="Invoice or bill *">
                        <select required value={form.target} onChange={choose}>
                            <option value="">Choose…</option>
                            {targets.map((t) => <option key={t._id} value={t._id}>{t.label} ({amt(t.due, t.currency)} owed)</option>)}
                        </select>
                    </Field>
                    <Field label={`Amount (${advance.currency}) *`}><input type="number" min="0" step="any" required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
                    <Field label="Date *"><input type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} /></Field>
                </div>
            )}
            <div className="adm-form-actions">
                {targets.length > 0 && <button type="submit" className="adm-btn adm-btn--primary">Set off</button>}
                <button type="button" className="adm-btn" onClick={onClose}>Close</button>
            </div>
        </form>
    );
};

const Advances = ({ user }) => {
    const meta = useFinMeta();
    const { res, error, send } = useSend(`${FIN}/advances`);
    const [choosing, setChoosing] = useState('');
    const edit = can(user, 'fin', 'write');
    const advances = res?.data || [];
    const chosen = advances.find((a) => a._id === choosing);
    const targets = chosen ? res.targets.filter((t) => t.party === chosen.party?._id && t.branch === chosen.branch && t.currency === chosen.currency) : [];

    return (
        <>
            <PageTitle title="Advances" sub="Money received or paid ahead of an invoice or bill." />
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : !advances.length ? <Empty title="No advances yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">From / to</th><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Left</th><th scope="col">Set off against</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {advances.map((a) => (
                                <tr key={a._id}>
                                    <td><span className="adm-strong">{a.party?.name}</span><span className="adm-sub">{a.party?.kind === 'vendor' ? 'Paid to vendor' : 'From customer'}</span></td>
                                    <td>{showDay(a.date)}<span className="adm-sub">{[a.method, a.reference].filter(Boolean).join(' · ')}</span></td>
                                    <td>{amt(a.amount, a.currency)}</td>
                                    <td>{a.balance ? amt(a.balance, a.currency) : '–'}</td>
                                    <td>
                                        {!a.uses.length && '–'}
                                        {a.uses.map((u) => (
                                            <span className="adm-sub" key={u._id}>
                                                {u.label}: {amt(u.amount, a.currency)}{' '}
                                                {edit && <button type="button" className="adm-link" onClick={() => window.confirm('Remove this set-off? The amount becomes owed again.') && send(`${FIN}/advances/uses/${u._id}`, { method: 'DELETE' })}>remove</button>}
                                            </span>
                                        ))}
                                    </td>
                                    <td className="adm-actions">
                                        {edit && a.balance > 0 && <button type="button" onClick={() => setChoosing(a._id)}>Set off</button>}
                                        {can(user, 'fin', 'approve') && !a.uses.length && <button type="button" className="adm-danger" onClick={() => window.confirm('Void this advance? It stays in the records, marked as voided.') && send(`${FIN}/payments/${a._id}/void`)}>Void</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {chosen && <SetOff key={chosen._id} advance={chosen} targets={targets} send={send} onClose={() => setChoosing('')} />}
            {edit && meta && res && <NewAdvance meta={meta} parties={res.parties} send={send} />}
        </>
    );
};

export default Advances;
