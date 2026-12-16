import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, ROLE_LABELS } from '../session';
import { Spinner, ErrorNote } from '../AdminUi';
import { CRM } from '../crm/shared';

// The permission table of one module (HR or Finance), for Super Admin.
const ModuleAccess = ({ module, title, help, permissionLabels, scopeLabels, scopeTitle, ariaName }) => {
    const { data, error, stale, reload } = useAdminData(`${CRM}/roles`);
    const [actionError, setActionError] = useState('');
    const view = data || stale;

    const update = async (role, change) => {
        setActionError('');
        try {
            await adminRequest(`${CRM}/roles/${role.key}`, { method: 'PATCH', body: { [module]: change } });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    const toggle = (role, permission) => {
        const current = role[module].permissions;
        const next = current.includes(permission)
            ? (permission === 'view' ? [] : current.filter((p) => p !== permission))
            : [...current, permission];
        update(role, { permissions: next });
    };

    return (
        <section className="adm-card">
            <h2>{title}</h2>
            <p className="adm-muted">{help}</p>
            <ErrorNote>{error || actionError}</ErrorNote>
            {!view ? <Spinner /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">Role</th>
                                {view[module].actions.map((p) => <th key={p} scope="col">{permissionLabels[p]}</th>)}
                                <th scope="col">{scopeTitle}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {view.data.map((role) => {
                                const name = role.custom ? role.name : ROLE_LABELS[role.key];
                                const fixed = role.key === 'super_admin';
                                return (
                                    <tr key={role.key}>
                                        <td className="adm-strong">{name}</td>
                                        {view[module].actions.map((p) => (
                                            <td key={p}>
                                                <input type="checkbox" aria-label={`${name}: ${ariaName} ${permissionLabels[p]}`} checked={role[module].permissions.includes(p)} disabled={fixed} onChange={() => toggle(role, p)} />
                                            </td>
                                        ))}
                                        <td>
                                            <select aria-label={`${name}: ${ariaName} ${scopeTitle}`} value={role[module].scope} disabled={fixed || !role[module].permissions.length} onChange={(e) => update(role, { scope: e.target.value })}>
                                                {view[module].scopes.map((s) => <option key={s} value={s}>{scopeLabels[s]}</option>)}
                                            </select>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
};

export default ModuleAccess;
