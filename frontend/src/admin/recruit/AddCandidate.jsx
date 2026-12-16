import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminRequest } from '../session';
import { ErrorNote, Field } from '../AdminUi';
import ImportBox from '../ImportBox';
import { APP_SOURCES } from '../format';

const BLANK = { name: '', email: '', phone: '', job: '', position: '', source: 'walk_in', experience: '', currentCompany: '', expectedCtc: '', noticePeriod: '', note: '' };
const SOURCES = APP_SOURCES.filter((s) => s.value !== 'website');

// Someone who did not come through the website: typed in one by one, or a list from a spreadsheet.
const AddCandidate = ({ jobs, onDone, onClose }) => {
    const [form, setForm] = useState(BLANK);
    const [file, setFile] = useState(null);
    const [consent, setConsent] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [added, setAdded] = useState('');
    const [seen, setSeen] = useState([]);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const input = (key, title, props) => <Field label={title}><input value={form[key]} onChange={set(key)} {...props} /></Field>;

    const check = async () => {
        if (!form.email && !form.phone) return setSeen([]);
        const query = new URLSearchParams({ email: form.email, phone: form.phone.replace(/[\s-]/g, '') });
        return adminRequest(`/api/admin/applications/duplicates?${query}`).then((res) => setSeen(res.data)).catch(() => {});
    };

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setAdded('');
        setBusy(true);
        const body = new FormData();
        Object.entries(form).forEach(([k, v]) => body.append(k, v));
        body.append('consent', String(consent));
        if (file) body.append('resume', file);
        try {
            const res = await adminRequest('/api/admin/applications', { body });
            setAdded(res.data._id);
            setForm({ ...BLANK, job: form.job, position: form.position, source: form.source });
            setFile(null);
            setSeen([]);
            e.target.reset();
            onDone();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <form className="adm-card adm-form" onSubmit={submit}>
                <h2>Add a candidate</h2>
                <div className="adm-grid">
                    {input('name', 'Full name *', { required: true, maxLength: 120 })}
                    {input('phone', 'Phone', { type: 'tel', maxLength: 30, onBlur: check })}
                    {input('email', 'Email', { type: 'email', onBlur: check })}
                    <Field label="Job opening">
                        <select value={form.job} onChange={set('job')}>
                            <option value="">Not against an opening</option>
                            {jobs.map((j) => <option key={j._id} value={j._id}>{j.title} ({j.location})</option>)}
                        </select>
                    </Field>
                    {!form.job && input('position', 'Position *', { required: true, maxLength: 160 })}
                    <Field label="Source"><select value={form.source} onChange={set('source')}>{SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field>
                    {input('experience', 'Experience', { maxLength: 60 })}
                    {input('currentCompany', 'Current company', { maxLength: 120 })}
                    {input('expectedCtc', 'Expected pay', { maxLength: 60 })}
                    {input('noticePeriod', 'Notice period', { maxLength: 40 })}
                    <Field label="Résumé" hint="PDF, JPG or PNG, up to 5 MB."><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0])} /></Field>
                    <Field label="Note" full><input maxLength={2000} value={form.note} onChange={set('note')} /></Field>
                </div>
                {seen.length > 0 && (
                    <p className="adm-error" role="alert">
                        Already on file: {seen.map((s, i) => <span key={s._id}>{i > 0 && ', '}<Link to={`/admin/applications/${s._id}`}>{s.firstName} {s.lastName} ({s.position})</Link></span>)}
                    </p>
                )}
                <label className="crm-check"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} /> The candidate agreed to their details being kept</label>
                <ErrorNote>{error}</ErrorNote>
                {added && <p className="adm-success" role="status">Candidate added. <Link to={`/admin/applications/${added}`}>Open</Link></p>}
                <div className="adm-form-actions">
                    <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Add candidate</button>
                    <button type="button" className="adm-btn" onClick={onClose}>Close</button>
                </div>
            </form>
            <ImportBox
                title="Import candidates" hint="Such as a list saved from Naukri or LinkedIn. Tick the consent box above first. Candidates already on file are left out."
                columns={['name', 'email', 'phone', 'position', 'experience', 'currentcompany', 'expectedpay', 'noticeperiod', 'location', 'source']}
                sample={['Asha Rao', 'asha@example.com', '9000000001', 'Designer', '3 years', 'Example Ltd', '6 LPA', '30 days', 'Bengaluru', 'naukri']}
                path="/api/admin/applications/import" extra={{ consent, source: form.source, job: form.job }} disabled={!consent} onDone={onDone}
            />
        </>
    );
};

export default AddCandidate;
