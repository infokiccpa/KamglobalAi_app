import { useState } from 'react';
import { ErrorNote, Field } from '../AdminUi';
import { label } from '../crm/shared';

const TEXT = ['name', 'department', 'designation', 'joinedOn', 'probationEnds', 'exitedOn', 'workEmail', 'personalEmail', 'phone', 'dob',
    'address', 'emergencyName', 'emergencyRelation', 'emergencyPhone'];

const toForm = (employee, meta) => ({
    ...Object.fromEntries(TEXT.map((k) => [k, employee?.[k] || ''])),
    branch: employee?.branch || meta.branchOnly || meta.branches[0]?._id || '',
    type: employee?.type || 'full_time',
    status: employee?.status || 'active',
    user: employee?.user?._id || '',
});

const EmployeeForm = ({ employee, meta, onSave, onCancel, submitLabel = 'Save employee' }) => {
    const [initial] = useState(() => toForm(employee, meta));
    const [form, setForm] = useState(initial);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const input = (key, title, props) => <Field label={title}><input value={form[key]} onChange={set(key)} {...props} /></Field>;

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setBusy(true);
        // Only changed fields are sent for an existing record.
        const body = Object.fromEntries(Object.entries(form).filter(([k, v]) => !employee || v !== initial[k]));
        try {
            await onSave(body);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{employee ? 'Details' : 'New employee'}</h2>
            <div className="adm-grid">
                {input('name', 'Full name *', { required: true, maxLength: 120 })}
                <Field label="Branch *">
                    <select required value={form.branch} onChange={set('branch')}>
                        {meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                    </select>
                </Field>
                <Field label="Login account" hint="Lets this person use self service. Create logins under Users & access.">
                    <select value={form.user} onChange={set('user')}>
                        <option value="">No login</option>
                        {meta.users.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.email})</option>)}
                    </select>
                </Field>
                {input('department', 'Department', { list: 'hr-departments' })}
                {input('designation', 'Designation', { list: 'hr-designations' })}
                <Field label="Employment type">
                    <select value={form.type} onChange={set('type')}>
                        {meta.types.map((t) => <option key={t} value={t}>{label(t)}</option>)}
                    </select>
                </Field>
                <Field label="Status">
                    <select value={form.status} onChange={set('status')}>
                        {meta.statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                    </select>
                </Field>
                {input('joinedOn', 'Joining date', { type: 'date' })}
                {input('probationEnds', 'Probation ends', { type: 'date' })}
                {form.status !== 'active' && input('exitedOn', 'Last working day', { type: 'date' })}
                {input('workEmail', 'Work email', { type: 'email' })}
                {input('personalEmail', 'Personal email', { type: 'email' })}
                {input('phone', 'Phone', { type: 'tel' })}
                {input('dob', 'Date of birth', { type: 'date' })}
                {input('emergencyName', 'Emergency contact')}
                {input('emergencyRelation', 'Relation')}
                {input('emergencyPhone', 'Emergency phone', { type: 'tel' })}
                <Field label="Address" full><textarea rows={2} maxLength={500} value={form.address} onChange={set('address')} /></Field>
            </div>
            <datalist id="hr-departments">{meta.departments.map((d) => <option key={d} value={d} />)}</datalist>
            <datalist id="hr-designations">{meta.designations.map((d) => <option key={d} value={d} />)}</datalist>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>{submitLabel}</button>
                {onCancel && <button type="button" className="adm-btn" onClick={onCancel}>Cancel</button>}
            </div>
        </form>
    );
};

export default EmployeeForm;
