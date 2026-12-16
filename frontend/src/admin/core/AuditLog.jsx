import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { PageTitle, Spinner, ErrorNote, Pager } from '../AdminUi';
import { formatDate } from '../format';
import { label } from '../crm/shared';

const AuditLog = () => {
    const [entity, setEntity] = useState('');
    const [page, setPage] = useState(1);
    const { data, error, loading, stale } = useAdminData(`/api/admin/core/audit?page=${page}&entity=${encodeURIComponent(entity)}`);
    const view = data || stale;
    const entries = view?.data || [];

    return (
        <>
            <PageTitle title="Audit log" sub="Who changed what, and when. Entries cannot be edited or removed." />
            <div className="adm-filters">
                <select aria-label="Show changes to" value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}>
                    <option value="">All changes</option>
                    {(view?.entities || []).map((name) => <option key={name} value={name}>{label(name)}</option>)}
                </select>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {loading && !view ? <Spinner /> : !entries.length ? <p className="adm-muted">Nothing recorded yet.</p> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">When</th>
                                <th scope="col">Who</th>
                                <th scope="col">What</th>
                                <th scope="col">Changes</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.map((e) => (
                                <tr key={e._id}>
                                    <td>{formatDate(e.createdAt, true)}</td>
                                    <td className="adm-strong">{e.byName}</td>
                                    <td>{label(e.action)} {e.entity}<span className="adm-sub">{e.label}</span></td>
                                    <td>
                                        {e.changes.map((c) => (
                                            <span key={c.field} className="adm-sub">{label(c.field)}: {c.from ? `${c.from} → ` : ''}{c.to || '(empty)'}</span>
                                        ))}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {view && <Pager page={view.page} pages={view.pages} onChange={setPage} />}
        </>
    );
};

export default AuditLog;
