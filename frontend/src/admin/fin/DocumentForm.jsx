import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { ErrorNote, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { FIN, TAX_LABELS, amt } from './shared';

const LINE = { description: '', hsn: '', qty: 1, rate: '', taxRate: 0 };

// A draft quotation, invoice or credit note. The server works out the final totals.
const DocumentForm = ({ doc, meta, onSave, onCancel, submitLabel = 'Save draft' }) => {
    const customers = useAdminData(`${FIN}/parties?kind=customer`).data?.data || [];
    const [form, setForm] = useState(() => ({
        kind: doc?.kind || 'invoice',
        branch: doc?.branch || meta.branches[0]?._id || '',
        customer: doc?.customer || '',
        date: doc?.date || dateInput(new Date()),
        dueDate: doc?.dueDate || '',
        currency: doc?.currency || meta.branches[0]?.currency || 'INR',
        taxType: doc?.taxType || '',
        notes: doc?.notes || '',
        project: doc?.project || '',
        contract: doc?.contract || '',
        bankAccount: doc?.bankAccount || '',
        exchangeRate: doc?.status === 'draft' ? doc?.exchangeRate || '' : '',
    }));
    const contracts = useAdminData(form.customer ? `${FIN}/contracts?customer=${form.customer}` : null).data?.data || [];
    const [lines, setLines] = useState(() => (doc?.lines || [LINE]).map((l) => ({ ...l })));
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const credit = doc?.kind === 'credit_note';
    const company = meta.companies.find((c) => c.branch === form.branch);
    const rates = company?.taxRates || [0];

    const set = (key) => (e) => {
        const { value } = e.target;
        const branch = key === 'branch' && meta.branches.find((b) => b._id === value);
        setForm((f) => ({ ...f, [key]: value, ...(key === 'customer' ? { contract: '' } : {}), ...(branch ? { currency: branch.currency } : {}) }));
    };
    const setLine = (i, key) => (e) => setLines((all) => all.map((l, n) => (n === i ? { ...l, [key]: e.target.value } : l)));
    const services = company?.services || [];
    // Typing or picking a saved service fills in the rest of the line.
    const describe = (i) => (e) => {
        const description = e.target.value;
        const found = services.find((s) => s.name === description);
        setLines((all) => all.map((l, n) => (n === i ? { ...l, description, ...(found && { hsn: found.hsn, rate: found.rate, taxRate: found.taxRate }) } : l)));
    };
    const foreign = form.currency !== meta.branches.find((b) => b._id === form.branch)?.currency;

    const estimate = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            // An empty tax type lets the server pick it from the customer's state and country.
            const body = { ...form, lines, taxType: form.taxType || undefined, dueDate: form.dueDate || undefined };
            await onSave(body);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{doc ? 'Edit draft' : 'New document'}</h2>
            <div className="adm-grid">
                {!doc && (
                    <Field label="Document">
                        <select value={form.kind} onChange={set('kind')}>
                            <option value="invoice">Invoice</option>
                            <option value="quote">Quotation</option>
                        </select>
                    </Field>
                )}
                {!credit && (
                    <>
                        <Field label="Branch *">
                            <select required value={form.branch} onChange={set('branch')}>
                                {meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                            </select>
                        </Field>
                        <Field label="Customer *" hint="Add new ones under “Customers & vendors”.">
                            <select required value={form.customer} onChange={set('customer')}>
                                <option value="">Choose…</option>
                                {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                            </select>
                        </Field>
                        <Field label="Currency">
                            <select value={form.currency} onChange={set('currency')}>
                                {meta.currencies.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </Field>
                        <Field label="Tax">
                            <select value={form.taxType} onChange={set('taxType')}>
                                <option value="">Pick automatically</option>
                                {meta.taxTypes.map((t) => <option key={t} value={t}>{TAX_LABELS[t]}</option>)}
                            </select>
                        </Field>
                    </>
                )}
                {company?.bankAccounts?.length > 0 && (
                    <Field label="Bank account to print">
                        <select value={form.bankAccount} onChange={set('bankAccount')}>
                            <option value="">Standard bank details</option>
                            {company.bankAccounts.map((a) => <option key={a.label} value={a.label}>{a.label}</option>)}
                        </select>
                    </Field>
                )}
                {foreign && <Field label="Exchange rate" hint="Leave empty to use the saved rate."><input type="number" min="0" step="any" value={form.exchangeRate} onChange={set('exchangeRate')} /></Field>}
                <Field label="Date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                {form.kind !== 'credit_note' && <Field label={form.kind === 'quote' ? 'Valid until' : 'Due date'} hint="Leave empty to use the usual terms."><input type="date" value={form.dueDate} onChange={set('dueDate')} /></Field>}
            </div>

            <h3>Lines</h3>
            {lines.map((line, i) => (
                // Rows are only appended or removed whole, so the position identifies them.
                <div className="fin-line" key={i}>
                    <input required aria-label={`Line ${i + 1} description`} placeholder="Description" maxLength={500} list="fin-services" value={line.description} onChange={describe(i)} />
                    <input aria-label={`Line ${i + 1} HSN or SAC`} placeholder="HSN/SAC" maxLength={10} value={line.hsn} onChange={setLine(i, 'hsn')} />
                    <input required type="number" min="0.001" step="any" aria-label={`Line ${i + 1} quantity`} placeholder="Qty" value={line.qty} onChange={setLine(i, 'qty')} />
                    <input required type="number" min="0" step="any" aria-label={`Line ${i + 1} rate`} placeholder="Rate" value={line.rate} onChange={setLine(i, 'rate')} />
                    <select aria-label={`Line ${i + 1} tax percent`} value={line.taxRate} onChange={setLine(i, 'taxRate')}>
                        {[...new Set([...rates, Number(line.taxRate) || 0])].map((r) => <option key={r} value={r}>{r}% tax</option>)}
                    </select>
                    <button type="button" className="adm-btn" disabled={lines.length === 1} onClick={() => setLines((all) => all.filter((_, n) => n !== i))}>Remove</button>
                </div>
            ))}
            <p>
                <button type="button" className="adm-btn" onClick={() => setLines((all) => [...all, { ...LINE, taxRate: all.at(-1).taxRate }])}>Add line</button>
                <span className="adm-muted"> Before tax: {amt(estimate, form.currency)}</span>
            </p>
            <datalist id="fin-services">{services.map((s) => <option key={s.name} value={s.name} />)}</datalist>
            {contracts.length > 0 && (
                <Field label="Contract" hint="Optional. The contract on the customer’s CRM record that this bills against.">
                    <select value={form.contract} onChange={set('contract')}><option value="">None</option>{contracts.map((c) => <option key={c._id} value={c._id}>{c.title}{c.status === 'ended' ? ' (ended)' : ''}</option>)}</select>
                </Field>
            )}
            <Field label="Project" hint="Optional. Used for profit per project."><input maxLength={80} value={form.project} onChange={set('project')} /></Field>
            <Field label="Notes" full><textarea rows={2} maxLength={1000} value={form.notes} onChange={set('notes')} /></Field>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>{submitLabel}</button>
                {onCancel && <button type="button" className="adm-btn" onClick={onCancel}>Cancel</button>}
            </div>
        </form>
    );
};

export default DocumentForm;
