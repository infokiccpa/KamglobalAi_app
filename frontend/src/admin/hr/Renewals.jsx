import { Link } from 'react-router-dom';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Badge } from '../AdminUi';
import { DOCUMENT_LABELS, HR, showDay } from './shared';

const Renewals = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/renewals`);
    const rows = res?.data;
    const edit = can(user, 'hrm', 'write');
    const change = (row, renewalStatus) => {
        const renewalNote = renewalStatus ? window.prompt('Note (optional):', row.renewalNote) ?? '' : '';
        send(`${HR}/renewals/${row._id}`, { method: 'PATCH', body: { renewalStatus, renewalNote } });
    };
    return (
        <>
            <PageTitle title="Renewals" sub="Passports, IDs, visas and contracts that have expired or expire within six months." />
            <ErrorNote>{error}</ErrorNote>
            {!rows ? <Spinner /> : rows.length === 0 ? <Empty title="Nothing expiring soon" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Employee</th><th scope="col">Document</th><th scope="col">Expires</th><th scope="col">Renewal</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr key={r._id}>
                                    <td><Link to={`/admin/hr/employees/${r.employee._id}`} className="adm-strong">{r.employee.name}</Link></td>
                                    <td>{r.title}<span className="adm-sub">{DOCUMENT_LABELS[r.type]}</span></td>
                                    <td>{showDay(r.expiresOn)}<span className="adm-sub">{r.days < 0 ? 'Expired' : `in ${r.days} day(s)`}</span></td>
                                    <td>{r.renewalStatus ? <Badge value="draft" label={r.renewalStatus === 'started' ? 'Started' : 'Submitted'} /> : r.days < 0 ? <Badge value="closed" label="Expired" /> : <Badge value="closed" label="Not started" />}<span className="adm-sub">{r.renewalNote}</span></td>
                                    <td className="adm-actions">
                                        {edit && r.renewalStatus !== 'started' && <button type="button" onClick={() => change(r, 'started')}>Started</button>}
                                        {edit && r.renewalStatus !== 'submitted' && <button type="button" onClick={() => change(r, 'submitted')}>Submitted</button>}
                                        {edit && r.renewalStatus && <button type="button" onClick={() => change(r, '')}>Clear</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <p className="adm-muted">When the new document arrives, upload it on the employee’s page with its new expiry date. The old one drops off this list once removed.</p>
        </>
    );
};

export default Renewals;
