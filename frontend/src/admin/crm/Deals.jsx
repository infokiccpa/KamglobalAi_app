import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Badge } from '../AdminUi';
import { formatDate, toQuery } from '../format';
import { CRM, useCrmMeta, money, label } from './shared';

const Deals = ({ user }) => {
    const [params, setParams] = useSearchParams();
    const meta = useCrmMeta();
    const status = params.get('status') || '';
    const { data, error, loading, reload } = useAdminData(`${CRM}/deals${toQuery({ status })}`);
    const [actionError, setActionError] = useState('');
    const editable = can(user, 'crm', 'write');
    const deals = data?.data || [];

    const setStatus = async (deal, next) => {
        setActionError('');
        try {
            await adminRequest(`${CRM}/deals/${deal._id}`, { method: 'PATCH', body: { status: next } });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    return (
        <>
            <PageTitle title="Deals" sub="Contracts created from won leads. ACV is the yearly value; one-time work has none." />
            {meta && (
                <div className="adm-filters">
                    <select aria-label="Status" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })}>
                        <option value="">All statuses</option>
                        {meta.dealStatuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                    </select>
                </div>
            )}
            <ErrorNote>{error || actionError}</ErrorNote>
            {loading || !meta ? <Spinner /> : deals.length === 0 ? (
                <Empty title="No deals found">Open a lead and choose “Add a deal”.</Empty>
            ) : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr>
                                <th scope="col">Deal</th>
                                <th scope="col">Service</th>
                                <th scope="col">Contract value</th>
                                <th scope="col">ACV</th>
                                <th scope="col">Owner</th>
                                <th scope="col">Start</th>
                                <th scope="col">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {deals.map((d) => (
                                <tr key={d._id}>
                                    <td>
                                        <Link className="adm-strong" to={`/admin/crm/leads/${d.lead}`}>{d.companyName}</Link>
                                        <span className="adm-sub">{d.dealId}</span>
                                    </td>
                                    <td>{d.service || '–'}</td>
                                    <td>{money(d.contractValue, d.currency)}<span className="adm-sub">{d.durationMonths} months · {label(d.billingModel)}</span></td>
                                    <td>{money(d.acv, d.currency)}</td>
                                    <td>{d.owner?.name || '–'}</td>
                                    <td>{formatDate(d.startDate)}</td>
                                    <td>
                                        {editable ? (
                                            <select aria-label={`Status of ${d.dealId}`} value={d.status} onChange={(e) => setStatus(d, e.target.value)}>
                                                {meta.dealStatuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                                            </select>
                                        ) : <Badge value={d.status} label={label(d.status)} />}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Deals;
