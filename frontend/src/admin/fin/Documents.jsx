import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty } from '../AdminUi';
import { showDay } from '../hr/shared';
import DocumentForm from './DocumentForm';
import StatusBadge from './StatusBadge';
import { RepeatingList } from './Repeating';
import { dateInput } from '../crm/shared';
import { FIN, KIND_LABELS, amt, useFinMeta } from './shared';

const Documents = ({ user }) => {
    const [kind, setKind] = useState('');
    const [adding, setAdding] = useState(false);
    const navigate = useNavigate();
    const meta = useFinMeta();
    const { data, error, loading, stale } = useAdminData(`${FIN}/documents?kind=${kind}`);
    const docs = (data || stale)?.data || [];

    const create = async (body) => {
        const res = await adminRequest(`${FIN}/documents`, { body });
        navigate(`/admin/fin/documents/${res.data._id}`);
    };

    return (
        <>
            <PageTitle
                title="Quotes & invoices"
                sub="A draft gets its number when it is issued."
                actions={can(user, 'fin', 'write') && !adding && <button type="button" className="adm-btn adm-btn--primary" onClick={() => setAdding(true)}>New document</button>}
            />
            {adding && meta && <DocumentForm meta={meta} onSave={create} onCancel={() => setAdding(false)} />}
            <div className="adm-filters">
                <select aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                    <option value="">All documents</option>
                    {Object.entries(KIND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {loading && !docs.length ? <Spinner /> : !docs.length ? <Empty title="No documents yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr><th scope="col">Number</th><th scope="col">Customer</th><th scope="col">Date</th><th scope="col">Total</th><th scope="col">Outstanding</th><th scope="col">Status</th></tr>
                        </thead>
                        <tbody>
                            {docs.map((d) => (
                                <tr key={d._id}>
                                    <td><Link className="adm-strong" to={`/admin/fin/documents/${d._id}`}>{d.number || 'Draft'}</Link><span className="adm-sub">{KIND_LABELS[d.kind]}</span></td>
                                    <td>{d.customer?.name}</td>
                                    <td>{showDay(d.date)}</td>
                                    <td>{amt(d.total, d.currency)}</td>
                                    <td>{d.outstanding ? amt(d.outstanding, d.currency) : '–'}{d.outstanding > 0 && d.dueDate && d.dueDate < dateInput(new Date()) && <span className="adm-sub adm-danger">Overdue</span>}</td>
                                    <td><StatusBadge status={d.status} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <RepeatingList user={user} />
        </>
    );
};

export default Documents;
