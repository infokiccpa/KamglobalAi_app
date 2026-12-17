import { useState } from 'react';
import { UserPlus, Loader } from 'lucide-react';
import { useAdminData } from './useAdminData';
import { adminRequest, ROLE_LABELS } from './session';
import { PageTitle, Spinner, ErrorNote, Badge, Field } from './AdminUi';
import { formatDate } from './format';

const ROLE_HELP = {
    super_admin: 'Everything, including creating users and changing access. Receives application and enquiry emails.',
    admin: 'Jobs, applications, enquiries and resources. Full CRM access. Cannot create users. Receives application and enquiry emails.',
    hr: 'Post jobs and review applications. Receives application emails, and client hiring requests.',
    recruiter: 'Same hiring access as HR, plus enquiry updates. Receives application emails, and client hiring requests.',
    department_manager: 'Read-only view of jobs, applications, enquiries, resources and their team’s CRM leads. Receives application and enquiry emails.',
    sales: 'Works their own CRM leads (cannot delete them). Read jobs and update enquiries. Receives enquiry and product-request emails.',
    marketing: 'Publish resources and read enquiries. This role uses the dashboard.',
    viewer: 'Read-only: jobs, applications, résumés, enquiries and the CRM. This role uses the dashboard.',
    employee: 'Self service only: own attendance, leave, expense claims and documents. Connect the login to their record under Employees.',
    finance_manager: 'All of Finance, including issuing invoices and finance settings. Views the CRM.',
    accountant: 'Prepares invoices, bills and payments. Cannot issue or cancel documents.',
};

const BLANK = { name: '', email: '', role: 'hr', password: '', reportsTo: '', branch: '' };

const UsersAdmin = ({ user: me }) => {
    const { data, error, loading, reload } = useAdminData('/api/admin/users');
    const [form, setForm] = useState(BLANK);
    const crmRoles = useAdminData('/api/admin/crm/roles').data?.data || [];
    const labels = { ...ROLE_LABELS, ...Object.fromEntries(crmRoles.filter((r) => r.custom).map((r) => [r.key, r.name])) };
    const branches = useAdminData('/api/admin/core/branches').data?.data || [];
    const [busy, setBusy] = useState(false);
    const [formError, setFormError] = useState('');
    const [actionError, setActionError] = useState('');
    const [created, setCreated] = useState('');

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const create = async (e) => {
        e.preventDefault();
        setBusy(true);
        setFormError('');
        setCreated('');
        try {
            await adminRequest('/api/admin/users', { body: form });
            setCreated(`${form.name} can now sign in at /login with ${form.email}. Share the password with them securely.`);
            setForm(BLANK);
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const patch = async (u, body, confirmText) => {
        if (confirmText && !window.confirm(confirmText)) return;
        setActionError('');
        try {
            await adminRequest(`/api/admin/users/${u._id}`, { method: 'PATCH', body });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    const resetPassword = (u) => {
        const password = window.prompt(`New password for ${u.name} (at least 10 characters, with letters and numbers):`);
        if (password) patch(u, { password });
    };

    const remove = async (u) => {
        if (!window.confirm(`Delete ${u.name}'s account? Their notes stay on applications.`)) return;
        setActionError('');
        try {
            await adminRequest(`/api/admin/users/${u._id}`, { method: 'DELETE' });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    const users = data?.data || [];

    return (
        <>
            <PageTitle title="Users & access" sub="Create accounts for your team and choose what each person can do. Application and enquiry emails go to the roles that handle that work." />
            <ul className="adm-roles">
                {Object.entries(ROLE_HELP).map(([role, help]) => (
                    <li key={role}><Badge value={role} label={ROLE_LABELS[role]} /> {help}</li>
                ))}
            </ul>

            <form className="adm-card adm-form" onSubmit={create}>
                <h2>Add a user</h2>
                <div className="adm-grid">
                    <Field label="Full name *"><input required maxLength={80} value={form.name} onChange={set('name')} /></Field>
                    <Field label="Work email *"><input type="email" required value={form.email} onChange={set('email')} autoComplete="off" /></Field>
                    <Field label="Role">
                        <select value={form.role} onChange={set('role')}>
                            {Object.entries(labels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                    </Field>
                    <Field label="Reports to" hint="A manager limited to their team sees this person's leads.">
                        <select value={form.reportsTo} onChange={set('reportsTo')}>
                            <option value="">Nobody</option>
                            {(data?.data || []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
                        </select>
                    </Field>
                    <Field label="Branch">
                        <select value={form.branch} onChange={set('branch')}>
                            <option value="">Not set</option>
                            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                        </select>
                    </Field>
                    <Field label="Temporary password *" hint="At least 10 characters, with letters and numbers.">
                        <input type="password" required minLength={10} value={form.password} onChange={set('password')} autoComplete="new-password" />
                    </Field>
                </div>
                <ErrorNote>{formError}</ErrorNote>
                {created && <p className="adm-success" role="status">{created}</p>}
                <div className="adm-form-actions">
                    <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
                        {busy ? <Loader size={16} className="adm-spin" aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />} Create user
                    </button>
                </div>
            </form>

            <ErrorNote>{error || actionError}</ErrorNote>
            {loading ? <Spinner /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">User</th>
                                <th scope="col">Role</th>
                                <th scope="col">Reports to / Branch</th>
                                <th scope="col">Status</th>
                                <th scope="col">Last sign-in</th>
                                <th scope="col"><span className="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => {
                                const self = u._id === me._id;
                                return (
                                    <tr key={u._id}>
                                        <td>
                                            <span className="adm-strong">{u.name}{self ? ' (you)' : ''}</span>
                                            <span className="adm-sub">{u.email}</span>
                                        </td>
                                        <td>
                                            {self ? labels[u.role] : (
                                                <select aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => patch(u, { role: e.target.value })}>
                                                    {Object.entries(labels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                                </select>
                                            )}
                                        </td>
                                        <td>
                                            <select aria-label={`${u.name} reports to`} value={u.reportsTo || ''} onChange={(e) => patch(u, { reportsTo: e.target.value })}>
                                                <option value="">Nobody</option>
                                                {users.filter((o) => o._id !== u._id).map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
                                            </select>
                                            <select className="crm-stacked" aria-label={`Branch of ${u.name}`} value={u.branch || ''} onChange={(e) => patch(u, { branch: e.target.value })}>
                                                <option value="">Not set</option>
                                                {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                                            </select>
                                        </td>
                                        <td><Badge value={u.active ? 'active' : 'inactive'} label={u.active ? 'Active' : 'Disabled'} />{u.twoFactorEnabled && <span className="adm-sub">Two-step on</span>}</td>
                                        <td>{formatDate(u.lastLoginAt, true)}</td>
                                        <td className="adm-actions">
                                            {!self && (
                                                <>
                                                    <button type="button" onClick={() => resetPassword(u)}>Reset password</button>
                                                    {u.twoFactorEnabled && <button type="button" onClick={() => patch(u, { resetTwoFactor: true }, `Turn off two-step sign-in for ${u.name}? Do this only if they have lost their phone and you are sure it is them.`)}>Reset two-step</button>}
                                                    {u.active
                                                        ? <button type="button" onClick={() => patch(u, { active: false }, `Disable ${u.name}? They will be signed out immediately.`)}>Disable</button>
                                                        : <button type="button" onClick={() => patch(u, { active: true })}>Enable</button>}
                                                    <button type="button" className="adm-danger" onClick={() => remove(u)}>Delete</button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default UsersAdmin;
