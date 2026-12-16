import { useState } from 'react';
import { adminRequest, can, downloadFile } from '../session';
import { ErrorNote, Field } from '../AdminUi';
import { FIN } from './shared';

// On an issued Indian invoice: download the portal file, then enter what the portal returns.
const EInvoice = ({ doc, user, onSaved }) => {
    const [form, setForm] = useState(() => ({ irn: '', ackNo: '', ackDate: '', qr: '', ...doc.einvoice }));
    const [error, setError] = useState('');
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            await adminRequest(`${FIN}/documents/${doc._id}/irn`, { method: 'PUT', body: form });
            onSaved();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <details className="adm-card fin-noprint">
            <summary>E-invoice (only if it applies to your turnover)</summary>
            <p className="adm-muted">Download the file, upload it on the government e-invoice portal, then paste back the IRN and the signed QR text it gives.</p>
            {can(user, 'fin', 'export') && <button type="button" className="adm-btn" onClick={() => downloadFile(`${FIN}/documents/${doc._id}/einvoice`, 'einvoice.json').catch((err) => setError(err.message))}>Download portal file (JSON)</button>}
            {can(user, 'fin', 'write') && (
                <form className="adm-form" onSubmit={submit}>
                    <div className="adm-grid">
                        <Field label="IRN *"><input required maxLength={64} value={form.irn || ''} onChange={set('irn')} /></Field>
                        <Field label="Acknowledgement number"><input maxLength={40} value={form.ackNo || ''} onChange={set('ackNo')} /></Field>
                        <Field label="Acknowledgement date"><input maxLength={30} value={form.ackDate || ''} onChange={set('ackDate')} /></Field>
                        <Field label="Signed QR text" full><textarea rows={3} maxLength={4000} value={form.qr || ''} onChange={set('qr')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn">Save e-invoice details</button></div>
                </form>
            )}
            <ErrorNote>{error}</ErrorNote>
        </details>
    );
};

export default EInvoice;
