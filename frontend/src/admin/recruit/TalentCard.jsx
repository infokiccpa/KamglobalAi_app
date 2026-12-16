import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { ErrorNote, Field } from '../AdminUi';

const TalentCard = ({ application: a, busy, onSave }) => {
    const [form, setForm] = useState({ tags: (a.tags || []).join(', '), rating: a.rating || 0, inPool: Boolean(a.inPool) });
    const [job, setJob] = useState('');
    const [error, setError] = useState('');
    const jobs = useAdminData('/api/admin/jobs').data?.data || [];
    const navigate = useNavigate();
    const addToJob = async () => {
        setError('');
        try {
            const { data } = await adminRequest(`/api/admin/applications/${a._id}/add-to-job`, { body: { job } });
            navigate(`/admin/applications/${data._id}`);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="adm-card">
            <h2>Talent pool</h2>
            <form className="adm-form" onSubmit={(e) => { e.preventDefault(); onSave({ ...form, tags: form.tags.split(',') }); }}>
                <div className="adm-grid">
                    <Field label="Tags" hint="Separate with commas, like react, kuwait-visa."><input maxLength={600} value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} /></Field>
                    <Field label="Rating">
                        <select value={form.rating} onChange={(e) => setForm((f) => ({ ...f, rating: Number(e.target.value) }))}>
                            {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n ? '★'.repeat(n) : 'Not rated'}</option>)}
                        </select>
                    </Field>
                </div>
                <label className="crm-check"><input type="checkbox" checked={form.inPool} onChange={(e) => setForm((f) => ({ ...f, inPool: e.target.checked }))} /> Keep for later openings</label>
                <div className="adm-form-actions"><button type="submit" className="adm-btn" disabled={busy}>Save</button></div>
            </form>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-filters">
                <select aria-label="Add to another job" value={job} onChange={(e) => setJob(e.target.value)}>
                    <option value="">Add to another job…</option>
                    {jobs.filter((j) => j._id !== a.job?._id).map((j) => <option key={j._id} value={j._id}>{j.title} ({j.location})</option>)}
                </select>
                <button type="button" className="adm-btn" disabled={!job} onClick={addToJob}>Add</button>
            </div>
        </section>
    );
};

export default TalentCard;
