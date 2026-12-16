import { useState } from 'react';
import { adminRequest, downloadFile } from '../session';
import { ErrorNote, Field } from '../AdminUi';
import { HR, DOCUMENT_LABELS, showDay } from './shared';

// Private details (masked until asked for) and documents of one employee.
export const PrivateDetails = ({ employee, canEdit, labels, onSaved }) => {
    const [full, setFull] = useState(null);
    const [form, setForm] = useState({});
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);

    const reveal = async () => {
        setError('');
        try {
            setFull((await adminRequest(`${HR}/employees/${employee._id}/private`)).data);
        } catch (err) {
            setError(err.message);
        }
    };

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setSaved(false);
        try {
            await adminRequest(`${HR}/employees/${employee._id}/private`, { method: 'PUT', body: form });
            setForm({});
            setFull(null);
            setSaved(true);
            onSaved();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="adm-card">
            <div className="hr-row">
                <h2>Bank and identity</h2>
                <button type="button" className="adm-btn" onClick={full ? () => setFull(null) : reveal}>{full ? 'Hide' : 'Show full numbers'}</button>
            </div>
            <dl className="hr-facts">
                {Object.entries(labels).map(([key, title]) => (
                    <div key={key}><dt>{title}</dt><dd>{(full || employee.private)[key] || '–'}</dd></div>
                ))}
            </dl>
            <ErrorNote>{error}</ErrorNote>
            {saved && <p className="adm-success" role="status">Private details saved.</p>}
            {canEdit && (
                <form className="adm-form" onSubmit={submit}>
                    <h3>Change</h3>
                    <div className="adm-grid">
                        {Object.entries(labels).map(([key, title]) => (
                            <Field key={key} label={title}>
                                <input maxLength={80} autoComplete="off" placeholder="Unchanged" value={form[key] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
                            </Field>
                        ))}
                    </div>
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn" disabled={!Object.keys(form).length}>Save private details</button>
                    </div>
                </form>
            )}
        </section>
    );
};

export const Documents = ({ employee, documents, canEdit, onChanged }) => {
    const [form, setForm] = useState({ title: '', type: 'other', expiresOn: '' });
    const [file, setFile] = useState(null);
    const [error, setError] = useState('');
    const [inputKey, setInputKey] = useState(0);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const run = async (action) => {
        setError('');
        try {
            await action();
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        }
    };

    const upload = async (e) => {
        e.preventDefault();
        const body = new FormData();
        Object.entries(form).forEach(([k, v]) => body.append(k, v));
        body.append('file', file);
        if (await run(() => adminRequest(`${HR}/employees/${employee._id}/documents`, { body }))) {
            setForm({ title: '', type: 'other', expiresOn: '' });
            setFile(null);
            setInputKey((k) => k + 1);
            onChanged();
        }
    };

    const remove = async (doc) => {
        if (!window.confirm(`Delete "${doc.title}"? The file is removed for good.`)) return;
        if (await run(() => adminRequest(`${HR}/documents/${doc._id}`, { method: 'DELETE' }))) onChanged();
    };

    return (
        <section className="adm-card">
            <h2>Documents</h2>
            {!documents.length ? <p className="adm-muted">No documents yet.</p> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr><th scope="col">Document</th><th scope="col">Expires</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                        </thead>
                        <tbody>
                            {documents.map((d) => (
                                <tr key={d._id}>
                                    <td><span className="adm-strong">{d.title}</span><span className="adm-sub">{DOCUMENT_LABELS[d.type]}</span></td>
                                    <td>{showDay(d.expiresOn)}</td>
                                    <td className="adm-actions">
                                        <button type="button" onClick={() => run(() => downloadFile(`${HR}/documents/${d._id}`, d.originalName))}>Download</button>
                                        {canEdit && <button type="button" className="adm-danger" onClick={() => remove(d)}>Delete</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <ErrorNote>{error}</ErrorNote>
            {canEdit && (
                <form className="adm-form" onSubmit={upload}>
                    <h3>Add a document</h3>
                    <div className="adm-grid">
                        <Field label="Title *"><input required maxLength={120} value={form.title} onChange={set('title')} /></Field>
                        <Field label="Kind">
                            <select value={form.type} onChange={set('type')}>
                                {Object.entries(DOCUMENT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                        </Field>
                        <Field label="Expiry date"><input type="date" value={form.expiresOn} onChange={set('expiresOn')} /></Field>
                        <Field label="File *" hint="PDF, JPG or PNG, up to 5 MB.">
                            <input key={inputKey} type="file" required accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0])} />
                        </Field>
                    </div>
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn">Upload</button>
                    </div>
                </form>
            )}
        </section>
    );
};
