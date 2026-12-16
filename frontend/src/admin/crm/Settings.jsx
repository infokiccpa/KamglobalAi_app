import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, ROLE_LABELS } from '../session';
import { PageTitle, Spinner, ErrorNote, Field } from '../AdminUi';
import { CRM } from './shared';

const PERMISSION_LABELS = { view: 'View', edit: 'Add and edit', delete: 'Delete leads', export: 'Export' };
const SCOPE_LABELS = { own: 'Their own', team: 'Their team', all: 'Everyone' };
const LIST_LABELS = {
    stages: 'Pipeline stages',
    sources: 'Lead sources',
    currentStatuses: 'Current statuses',
    services: 'Services',
    currencies: 'Currencies',
};

const Access = () => {
    const { data, error, loading, stale, reload } = useAdminData(`${CRM}/roles`);
    const [name, setName] = useState('');
    const [actionError, setActionError] = useState('');
    const view = data || stale;

    const send = async (path, options) => {
        setActionError('');
        try {
            await adminRequest(`${CRM}/roles${path}`, options);
            reload();
            return true;
        } catch (err) {
            setActionError(err.message);
            return false;
        }
    };

    const toggle = (role, permission) => {
        const has = role.permissions.includes(permission);
        // Removing "view" removes everything.
        const next = has
            ? (permission === 'view' ? [] : role.permissions.filter((p) => p !== permission))
            : [...role.permissions, permission];
        send(`/${role.key}`, { method: 'PATCH', body: { permissions: next } });
    };

    const update = (role, body) => send(`/${role.key}`, { method: 'PATCH', body });

    const add = async (e) => {
        e.preventDefault();
        if (await send('', { body: { name, permissions: ['view'] } })) setName('');
    };

    return (
        <section className="adm-card">
            <h2>Who can use the CRM</h2>
            <p className="adm-muted">“Sees leads of” limits whose leads and deals a role can open: their own, their team’s (everyone who reports to them), or everyone’s.</p>
            <p className="adm-muted">Changes apply at once. A role you create here gives access to the CRM only, not to jobs, applications or other admin areas. Assign it under “Users &amp; access”.</p>
            <ErrorNote>{error || actionError}</ErrorNote>
            {loading && !view ? <Spinner /> : view && (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">Role</th>
                                {view.permissions.map((p) => <th key={p} scope="col">{PERMISSION_LABELS[p]}</th>)}
                                <th scope="col">Sees leads of</th>
                                <th scope="col">Audit log</th>
                                <th scope="col">Users</th>
                                <th scope="col"><span className="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {view.data.map((role) => {
                                const title = role.custom ? role.name : ROLE_LABELS[role.key];
                                return (
                                    <tr key={role.key}>
                                        <td className="adm-strong">{title}</td>
                                        {view.permissions.map((p) => (
                                            <td key={p}>
                                                <input type="checkbox" aria-label={`${title}: ${PERMISSION_LABELS[p]}`} checked={role.permissions.includes(p)} disabled={role.key === 'super_admin'} onChange={() => toggle(role, p)} />
                                            </td>
                                        ))}
                                        <td>
                                            <select aria-label={`${title}: sees leads of`} value={role.scope} disabled={role.key === 'super_admin' || !role.permissions.length} onChange={(e) => update(role, { scope: e.target.value })}>
                                                {view.scopes.map((s) => <option key={s} value={s}>{SCOPE_LABELS[s]}</option>)}
                                            </select>
                                        </td>
                                        <td>
                                            <input type="checkbox" aria-label={`${title}: Audit log`} checked={role.audit} disabled={role.key === 'super_admin'} onChange={() => update(role, { audit: !role.audit })} />
                                        </td>
                                        <td>{role.users}</td>
                                        <td className="adm-actions">
                                            {role.custom && (
                                                <button type="button" className="adm-danger" onClick={() => window.confirm(`Delete the role "${title}"?`) && send(`/${role.key}`, { method: 'DELETE' })}>Delete</button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
            <form className="adm-filters crm-new-role" onSubmit={add}>
                <input required maxLength={50} aria-label="New role name" placeholder="New role name" value={name} onChange={(e) => setName(e.target.value)} />
                <button type="submit" className="adm-btn adm-btn--primary">Create role</button>
            </form>
        </section>
    );
};

const toText = (lists) => Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.join('\n')]));

const ListForm = ({ lists, fixed }) => {
    const [text, setText] = useState(() => toText(lists));
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setSaved(false);
        try {
            const body = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.split('\n')]));
            const res = await adminRequest(`${CRM}/settings`, { method: 'PUT', body });
            setText(toText(res.data.lists));
            setSaved(true);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Dropdown lists</h2>
            <p className="adm-muted">One value per line, in the order you want them shown.</p>
            <div className="adm-grid">
                {Object.entries(LIST_LABELS).map(([key, title]) => (
                    <Field key={key} label={title} hint={fixed[key].length ? `Always kept: ${fixed[key].join(', ')}` : undefined}>
                        <textarea rows={9} value={text[key]} onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))} />
                    </Field>
                ))}
            </div>
            <ErrorNote>{error}</ErrorNote>
            {saved && <p className="adm-success" role="status">Lists saved.</p>}
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary">Save lists</button>
            </div>
        </form>
    );
};

const Settings = () => {
    const { data, error } = useAdminData(`${CRM}/settings`);
    return (
        <>
            <PageTitle title="CRM settings" sub="Access to the CRM and the values offered in its dropdowns." />
            <Access />
            <ErrorNote>{error}</ErrorNote>
            {data ? <ListForm lists={data.data.lists} fixed={data.data.fixed} /> : !error && <Spinner />}
        </>
    );
};

export default Settings;
