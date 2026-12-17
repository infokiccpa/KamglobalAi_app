import { Link } from 'react-router-dom';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Badge } from '../AdminUi';
import { HR, showDay } from './shared';

const Probation = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/probation`);
    const rows = res?.data;
    const decide = (row, decision) => {
        const until = decision === 'extend' ? window.prompt('Extend probation until (YYYY-MM-DD):') : '';
        if (decision === 'extend' && !until) return;
        const text = window.prompt('A note for the record (optional):') ?? '';
        send(`${HR}/probation/${row._id}`, { body: { decision, until, note: text } });
    };
    return (
        <>
            <PageTitle title="Probation" sub="People still on probation, soonest first. Confirm them or extend the period." />
            <ErrorNote>{error}</ErrorNote>
            {!rows ? <Spinner /> : rows.length === 0 ? <Empty title="Nobody on probation" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Employee</th><th scope="col">Probation ends</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr key={r._id}>
                                    <td><Link to={`/admin/hr/employees/${r._id}`} className="adm-strong">{r.name}</Link><span className="adm-sub">{r.designation}</span></td>
                                    <td>{showDay(r.probationEnds)}<span className="adm-sub">{r.days < 0 ? `${-r.days} day(s) overdue` : `in ${r.days} day(s)`}</span></td>
                                    <td>{r.probationStatus === 'extended' ? <Badge value="draft" label="Extended" /> : r.days < 0 ? <Badge value="closed" label="Decision due" /> : <Badge value="active" label="On probation" />}<span className="adm-sub">{r.probationNote}</span></td>
                                    <td className="adm-actions">
                                        {can(user, 'hrm', 'approve') && !r.mine && (
                                            <>
                                                <button type="button" onClick={() => decide(r, 'confirm')}>Confirm</button>
                                                <button type="button" onClick={() => decide(r, 'extend')}>Extend</button>
                                            </>
                                        )}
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

export default Probation;
