import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { PageTitle, Spinner, ErrorNote, Badge, Field } from '../AdminUi';

const CORE = '/api/admin/core';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BLANK = { code: '', name: '', country: '', currency: '', timezone: '', weekend: [0, 6], shiftStart: '09:30', active: true };

const toForm = (branch) => ({
    ...BLANK, ...branch,
    officeIps: (branch?.officeIps || []).join(', '),
    officeLocation: { lat: '', lng: '', radius: '', ...branch?.officeLocation },
});

const BranchForm = ({ branch, yourAddress, onDone, onCancel }) => {
    const [form, setForm] = useState(() => toForm(branch));
    const [error, setError] = useState('');
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const toggleDay = (day) => setForm((f) => ({
        ...f, weekend: f.weekend.includes(day) ? f.weekend.filter((d) => d !== day) : [...f.weekend, day].sort(),
    }));

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            await adminRequest(`${CORE}/branches${branch ? `/${branch._id}` : ''}`, { method: branch ? 'PATCH' : 'POST', body: { ...form, officeIps: form.officeIps.split(/[\s,]+/).filter(Boolean) } });
            if (!branch) setForm(toForm());
            onDone();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{branch ? `Edit ${branch.name}` : 'Add a branch'}</h2>
            <div className="adm-grid">
                <Field label="Branch name *"><input required maxLength={120} value={form.name} onChange={set('name')} /></Field>
                <Field label="Short code *" hint="Such as IN or KW."><input required maxLength={6} value={form.code} onChange={set('code')} /></Field>
                <Field label="Country code *" hint="Two letters: IN, KW."><input required maxLength={2} value={form.country} onChange={set('country')} /></Field>
                <Field label="Currency *" hint="Three letters: INR, KWD."><input required maxLength={3} value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value.toUpperCase() }))} /></Field>
                <Field label="Timezone *" hint="Such as Asia/Kolkata."><input required maxLength={60} value={form.timezone} onChange={set('timezone')} /></Field>
                <Field label="Work starts at" hint="Check-in more than 15 minutes later is marked late."><input type="time" required value={form.shiftStart} onChange={set('shiftStart')} /></Field>
            </div>
            <fieldset className="crm-days">
                <legend>Weekly off</legend>
                {DAYS.map((d, i) => (
                    <label key={d}><input type="checkbox" checked={form.weekend.includes(i)} onChange={() => toggleDay(i)} /> {d}</label>
                ))}
            </fieldset>
            <h3>Check-in only from the office (optional)</h3>
            <p className="adm-muted">Fill in either or both. With both empty, people can check in from anywhere.</p>
            <div className="adm-grid">
                <Field label="Office internet addresses (IP)" hint={yourAddress ? `Separate with commas. You are connected from ${yourAddress}.` : 'Separate with commas.'}><input maxLength={500} value={form.officeIps} onChange={set('officeIps')} /></Field>
                {[['lat', 'Office latitude'], ['lng', 'Office longitude'], ['radius', 'Allowed distance in metres']].map(([key, title]) => (
                    <Field key={key} label={title}><input type="number" step="any" value={form.officeLocation[key] ?? ''} onChange={(e) => setForm((f) => ({ ...f, officeLocation: { ...f.officeLocation, [key]: e.target.value } }))} /></Field>
                ))}
            </div>
            {branch && <label className="crm-check"><input type="checkbox" checked={form.active} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} /> Active</label>}
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary">{branch ? 'Save branch' : 'Add branch'}</button>
                {onCancel && <button type="button" className="adm-btn" onClick={onCancel}>Cancel</button>}
            </div>
        </form>
    );
};

const Branches = () => {
    const { data, error, loading, stale, reload } = useAdminData(`${CORE}/branches`);
    const [editing, setEditing] = useState(null);
    const branches = (data || stale)?.data || [];

    return (
        <>
            <PageTitle title="Branches" sub="Each company or office, with its own currency, timezone and weekly off." />
            <ErrorNote>{error}</ErrorNote>
            {loading && !branches.length ? <Spinner /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">Branch</th>
                                <th scope="col">Currency</th>
                                <th scope="col">Timezone</th>
                                <th scope="col">Weekly off</th>
                                <th scope="col">Status</th>
                                <th scope="col"><span className="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {branches.map((b) => (
                                <tr key={b._id}>
                                    <td><span className="adm-strong">{b.name}</span><span className="adm-sub">{b.code} · {b.country}</span></td>
                                    <td>{b.currency}</td>
                                    <td>{b.timezone}</td>
                                    <td>{b.weekend.map((d) => DAYS[d]).join(', ') || '–'}</td>
                                    <td><Badge value={b.active ? 'active' : 'inactive'} label={b.active ? 'Active' : 'Inactive'} /></td>
                                    <td className="adm-actions"><button type="button" onClick={() => setEditing(b)}>Edit</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {editing
                ? <BranchForm key={editing._id} branch={editing} yourAddress={data?.yourAddress} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />
                : <BranchForm key="new" yourAddress={data?.yourAddress} onDone={reload} />}
        </>
    );
};

export default Branches;
