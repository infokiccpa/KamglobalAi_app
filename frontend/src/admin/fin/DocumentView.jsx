import { useState } from 'react';
import { Link, useNavigate, useParams } from '../router';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { Spinner, ErrorNote, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import DocumentForm from './DocumentForm';
import StatusBadge from './StatusBadge';
import { RepeatForm } from './Repeating';
import EInvoice from './EInvoice';
import QrCode from './QrCode';
import { FIN, KIND_LABELS, METHODS, amt, useFinMeta, useFinLists, withValue } from './shared';

export const PaymentForm = ({ due, currency, onSave, tdsLabel }) => {
    const [form, setForm] = useState(() => ({ date: dateInput(new Date()), amount: due, tds: '', tdsSection: '', method: METHODS[0], reference: '' }));
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const { methods, tdsSections } = useFinLists();
    const section = tdsSections.find((s) => s.code === form.tdsSection);
    return (
        <form className="adm-form" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
            <div className="adm-grid">
                <Field label="Payment date *"><input type="date" required value={form.date} onChange={set('date')} /></Field>
                <Field label={`Amount (${currency}) *`}><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                {tdsLabel && <Field label={tdsLabel}><input type="number" min="0" step="any" value={form.tds} onChange={set('tds')} /></Field>}
                {tdsLabel && Number(form.tds) > 0 && <Field label="TDS section" hint={section ? `${section.label || section.code}${section.rate ? `, usual rate ${section.rate}%` : ''}${section.threshold ? `, threshold ${section.threshold}` : ''}. Rates are a reminder only.` : 'Choose one set in Finance settings, or type it.'}><input maxLength={20} list="fin-tds-sections" value={form.tdsSection} onChange={set('tdsSection')} /><datalist id="fin-tds-sections">{tdsSections.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}</datalist></Field>}
                <Field label="Method"><select value={form.method} onChange={set('method')}>{withValue(methods, form.method).map((m) => <option key={m} value={m}>{m}</option>)}</select></Field>
                <Field label="Reference"><input maxLength={100} value={form.reference} onChange={set('reference')} /></Field>
            </div>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary">Record payment</button>
            </div>
        </form>
    );
};

// The page as it is printed or saved as PDF.
const Sheet = ({ d }) => {
    const { seller, buyer, currency } = d;
    const gst = d.taxType === 'intra' || d.taxType === 'inter';
    const title = d.kind === 'invoice' && d.country === 'IN' && d.taxType !== 'none' ? 'Tax invoice' : KIND_LABELS[d.kind];
    return (
        <article className="adm-card fin-sheet">
            <header>
                <div>
                    <strong className="fin-seller">{seller.legalName || 'Company details not filled in'}</strong>
                    <p>{seller.address}</p>
                    {seller.taxId && <p>{d.country === 'IN' ? 'GSTIN' : 'Tax ID'}: {seller.taxId}</p>}
                    <p>{[seller.email, seller.phone].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="fin-title">
                    <h2>{title}</h2>
                    <p><b>{d.number || 'DRAFT'}</b></p>
                    <p>Date: {showDay(d.date)}</p>
                    {d.dueDate && <p>{d.kind === 'quote' ? 'Valid until' : 'Due'}: {showDay(d.dueDate)}</p>}
                    {d.source && <p>Against {d.source.number}</p>}
                    {gst && buyer?.state && <p>Place of supply: {buyer.state}</p>}
                </div>
            </header>
            <section>
                <small>Billed to</small>
                <strong>{buyer?.name}</strong>
                <p>{buyer?.address}</p>
                <p>{[buyer?.state, buyer?.country].filter(Boolean).join(', ')}</p>
                {buyer?.taxId && <p>{d.country === 'IN' ? 'GSTIN' : 'Tax ID'}: {buyer.taxId}</p>}
            </section>
            <div className="adm-table-wrap"><table className="adm-table">
                <thead><tr><th scope="col">Description</th><th scope="col">HSN/SAC</th><th scope="col">Qty</th><th scope="col">Rate</th><th scope="col">Tax</th><th scope="col">Amount</th></tr></thead>
                <tbody>
                    {d.lines.map((l, i) => (
                        <tr key={i}>
                            <td>{l.description}</td><td>{l.hsn}</td><td>{l.qty}</td><td>{amt(l.rate, currency)}</td><td>{l.taxRate}%</td><td>{amt(l.amount, currency)}</td>
                        </tr>
                    ))}
                </tbody>
            </table></div>
            <dl className="fin-totals">
                <div><dt>Subtotal</dt><dd>{amt(d.subtotal, currency)}</dd></div>
                {d.taxType === 'intra' && <><div><dt>CGST</dt><dd>{amt(d.cgst, currency)}</dd></div><div><dt>SGST</dt><dd>{amt(d.sgst, currency)}</dd></div></>}
                {d.taxType === 'inter' && <div><dt>IGST</dt><dd>{amt(d.igst, currency)}</dd></div>}
                {!gst && d.taxTotal > 0 && <div><dt>Tax</dt><dd>{amt(d.taxTotal, currency)}</dd></div>}
                <div className="fin-grand"><dt>Total</dt><dd>{amt(d.total, currency)}</dd></div>
            </dl>
            <p><b>In words:</b> {d.inWords}</p>
            {d.currency !== d.baseCurrency && d.baseTotal !== null && <p>Equivalent: {amt(d.baseTotal, d.baseCurrency)} at 1 {d.currency} = {d.rate} {d.baseCurrency}</p>}
            {d.einvoice?.irn && (
                <div className="fin-einvoice">
                    <p>IRN: {d.einvoice.irn}</p>
                    {d.einvoice.ackNo && <p>Ack: {d.einvoice.ackNo} {d.einvoice.ackDate}</p>}
                    {d.einvoice.qr && <QrCode text={d.einvoice.qr} />}
                </div>
            )}
            {d.taxType === 'export' && seller.exportNote && <p>{seller.exportNote}</p>}
            {d.notes && <p>{d.notes}</p>}
            {d.kind !== 'credit_note' && seller.bankDetails && <p><b>Payment to:</b> {seller.bankDetails}</p>}
            {d.terms && <p><b>Terms:</b> {d.terms}</p>}
            {d.status !== 'draft' && <p className="fin-sign">For {seller.legalName}<br /><br /><br />Authorised signatory</p>}
        </article>
    );
};

const DocumentView = ({ user }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const meta = useFinMeta();
    const { data, error, stale, reload } = useAdminData(`${FIN}/documents/${id}`);
    const [editing, setEditing] = useState(false);
    const [actionError, setActionError] = useState('');
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState('');
    const d = (data || (stale?.data?._id === id ? stale : null))?.data;
    if (!d) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;

    const edit = can(user, 'fin', 'write');
    const approve = can(user, 'fin', 'approve');
    const draft = d.status === 'draft';

    const act = async (path, options, confirmText) => {
        if (confirmText && !window.confirm(confirmText)) return null;
        setActionError('');
        setBusy(true);
        try {
            const res = await adminRequest(`${FIN}${path}`, { method: 'POST', ...options });
            reload();
            return res;
        } catch (err) {
            setActionError(err.message);
            return null;
        } finally {
            setBusy(false);
        }
    };
    const open = async (path) => {
        const res = await act(path);
        if (res) navigate(`/admin/fin/documents/${res.data._id}`);
    };
    const email = async (reminder) => {
        setSent('');
        const res = await act(`/documents/${id}/email`, { body: { reminder } }, `Send this ${reminder ? 'payment reminder' : 'document'} to ${d.customerEmail}?`);
        if (res) setSent(`Sent to ${res.data.to}.`);
    };
    const button = (text, onClick, kind = '') => <button type="button" className={`adm-btn ${kind}`} disabled={busy} onClick={onClick}>{text}</button>;

    return (
        <>
            <div className="fin-noprint">
                <p><Link to="/admin/fin/documents">← All documents</Link></p>
                <div className="fin-actions">
                    <StatusBadge status={d.status} />
                    {draft && edit && button('Edit', () => setEditing(true))}
                    {draft && approve && button('Issue', () => act(`/documents/${id}/issue`, {}, 'Issue this document? It gets a number and can no longer be edited.'), 'adm-btn--primary')}
                    {draft && edit && button('Delete draft', async () => {
                        if (await act(`/documents/${id}`, { method: 'DELETE' }, 'Delete this draft?')) navigate('/admin/fin/documents');
                    })}
                    {!draft && button('Print or save as PDF', () => window.print(), 'adm-btn--primary')}
                    {['issued', 'accepted'].includes(d.status) && edit && d.customerEmail && button('Email to customer', () => email(false))}
                    {d.kind === 'invoice' && d.status === 'issued' && d.outstanding > 0 && edit && d.customerEmail && button('Send reminder', () => email(true))}
                    {d.kind === 'quote' && d.status === 'issued' && edit && (
                        <>
                            {button('Accepted', () => act(`/documents/${id}/answer`, { body: { status: 'accepted' } }))}
                            {button('Rejected', () => act(`/documents/${id}/answer`, { body: { status: 'rejected' } }))}
                        </>
                    )}
                    {d.kind === 'quote' && ['issued', 'rejected'].includes(d.status) && edit && button('New version', () => open(`/documents/${id}/revise`))}
                    {d.kind === 'quote' && ['issued', 'accepted'].includes(d.status) && edit && button('Make invoice', () => open(`/documents/${id}/convert`))}
                    {d.kind === 'invoice' && d.status === 'issued' && d.outstanding > 0 && edit && button('Credit note', () => open(`/documents/${id}/credit-note`))}
                    {['issued', 'accepted'].includes(d.status) && approve && button('Cancel document', () => act(`/documents/${id}/cancel`, {}, 'Cancel this document? Its number stays used.'))}
                </div>
                <ErrorNote>{actionError}</ErrorNote>
                {sent && <p className="adm-success" role="status">{sent}</p>}
                {!draft && edit && !d.customerEmail && <p className="adm-muted">To email this, add an address to the customer under Customers &amp; vendors.</p>}
                {(d.emailedAt || d.remindedAt) && <p className="adm-muted">{d.emailedAt && `Emailed ${showDay(d.emailedAt.slice(0, 10))}. `}{d.remindedAt && `Last reminder ${showDay(d.remindedAt.slice(0, 10))}.`}</p>}
                {d.related.length > 0 && (
                    <p className="adm-muted">Linked: {d.related.map((r) => <Link key={r._id} to={`/admin/fin/documents/${r._id}`}> {r.number || `draft ${KIND_LABELS[r.kind].toLowerCase()}`}</Link>)}</p>
                )}
            </div>

            {editing && meta ? (
                <DocumentForm
                    doc={d}
                    meta={meta}
                    onCancel={() => setEditing(false)}
                    onSave={async (body) => {
                        await adminRequest(`${FIN}/documents/${id}`, { method: 'PATCH', body });
                        setEditing(false);
                        reload();
                    }}
                />
            ) : <Sheet d={d} />}

            {d.kind === 'invoice' && !draft && (
                <section className="adm-card fin-noprint">
                    <h2>Payments</h2>
                    <p className="adm-muted">Outstanding: {amt(d.outstanding, d.currency)}{d.credited > 0 && ` · credited ${amt(d.credited, d.currency)}`}</p>
                    {d.payments.length > 0 && (
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead><tr><th scope="col">Date</th><th scope="col">Received</th><th scope="col">TDS</th><th scope="col">Method</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                                <tbody>
                                    {d.payments.map((p) => (
                                        <tr key={p._id}>
                                            <td>{showDay(p.date)}</td>
                                            <td>{amt(p.amount, p.currency)}{p.voided && ' (voided)'}</td>
                                            <td>{p.tds ? amt(p.tds, p.currency) : '–'}</td>
                                            <td>{p.method}<span className="adm-sub">{p.reference}</span></td>
                                            <td className="adm-actions">
                                                {!p.voided && approve && <button type="button" className="adm-danger" onClick={() => act(`/payments/${p._id}/void`, {}, 'Void this payment? It stays in the records, marked as voided.')}>Void</button>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {edit && d.outstanding > 0 && <PaymentForm key={d.outstanding} due={d.outstanding} currency={d.currency} tdsLabel="TDS deducted by customer" onSave={(body) => act(`/documents/${id}/payments`, { body })} />}
                </section>
            )}
            {d.country === 'IN' && d.kind !== 'quote' && d.number && d.status !== 'cancelled' && !d.opening && <EInvoice key={`${id}-e`} doc={d} user={user} onSaved={reload} />}
            {d.kind === 'invoice' && d.status === 'issued' && edit && (d.repeats
                ? <p className="adm-muted fin-noprint">This invoice repeats. See or stop it under <Link to="/admin/fin/documents">Quotes &amp; invoices</Link>.</p>
                : <RepeatForm key={id} id={id} onSaved={reload} />)}
        </>
    );
};

export default DocumentView;
