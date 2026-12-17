import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty } from '../AdminUi';
import { HR, showDay } from './shared';
import { ClaimTable } from '../fin/Claims';
import { FIN } from '../fin/shared';
import { OvertimeWaiting } from './Overtime';

const Approvals = () => {
    const { data, error, loading, stale, reload } = useAdminData(`${HR}/approvals`);
    const [actionError, setActionError] = useState('');
    const view = (data || stale)?.data;
    const claimData = useAdminData(`${FIN}/claims`);
    const overtimeData = useAdminData(`${HR}/overtime`);
    const overtime = (overtimeData.data || overtimeData.stale)?.data?.waiting || [];
    const claims = ((claimData.data || claimData.stale)?.data || []).filter((c) => c.canDecide);

    const send = async (path, body) => {
        setActionError('');
        try {
            await adminRequest(`${HR}${path}`, { method: 'PATCH', body });
        } catch (err) {
            setActionError(err.message);
        }
        reload();
    };

    const reject = (id) => {
        const note = window.prompt('Reason for rejecting (the employee sees this):');
        if (note !== null) send(`/leave/${id}`, { status: 'rejected', note });
    };

    return (
        <>
            <PageTitle title="Approvals" sub="Leave, attendance corrections and expense claims waiting for you. Your own requests are decided by someone else." />
            <ErrorNote>{error || actionError}</ErrorNote>
            {loading && !view ? <Spinner /> : view && !view.leave.length && !view.attendance.length && !claims.length && !overtime.length ? <Empty title="Nothing waiting" /> : view && (
                <>
                    {claims.length > 0 && (
                        <section className="adm-card">
                            <h2>Expense claims</h2>
                            <ClaimTable claims={claims} onChange={claimData.reload} onError={setActionError} />
                        </section>
                    )}
                    {overtime.length > 0 && (
                        <section className="adm-card">
                            <h2>Overtime</h2>
                            <OvertimeWaiting rows={overtime} onDecide={async (id, status, note) => { setActionError(''); try { await adminRequest(`${HR}/overtime/${id}`, { method: 'PATCH', body: { status, note } }); } catch (err) { setActionError(err.message); } overtimeData.reload(); }} />
                        </section>
                    )}
                    {view.leave.length > 0 && (
                        <section className="adm-card">
                            <h2>Leave</h2>
                            <div className="adm-table-wrap">
                                <table className="adm-table">
                                    <thead><tr><th scope="col">Employee</th><th scope="col">Dates</th><th scope="col">Type</th><th scope="col">Days</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                                    <tbody>
                                        {view.leave.map((r) => (
                                            <tr key={r._id}>
                                                <td className="adm-strong">{r.employeeName}</td>
                                                <td>{showDay(r.from)}{r.to !== r.from && ` – ${showDay(r.to)}`}<span className="adm-sub">{r.reason}</span></td>
                                                <td>{r.type?.name}</td>
                                                <td>{r.days}</td>
                                                <td className="adm-actions">
                                                    <button type="button" onClick={() => send(`/leave/${r._id}`, { status: 'approved' })}>Approve</button>
                                                    <button type="button" className="adm-danger" onClick={() => reject(r._id)}>Reject</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}
                    {view.attendance.length > 0 && (
                        <section className="adm-card">
                            <h2>Attendance corrections</h2>
                            <div className="adm-table-wrap">
                                <table className="adm-table">
                                    <thead><tr><th scope="col">Employee</th><th scope="col">Date</th><th scope="col">Recorded</th><th scope="col">Asked for</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                                    <tbody>
                                        {view.attendance.map((r) => (
                                            <tr key={r._id}>
                                                <td className="adm-strong">{r.employeeName}</td>
                                                <td>{showDay(r.date)}</td>
                                                <td>{r.in || '–'} – {r.out || '–'}</td>
                                                <td>{r.request.in} – {r.request.out || '–'}<span className="adm-sub">{r.request.reason}</span></td>
                                                <td className="adm-actions">
                                                    <button type="button" onClick={() => send(`/attendance/${r._id}`, { approve: true })}>Approve</button>
                                                    <button type="button" className="adm-danger" onClick={() => send(`/attendance/${r._id}`, { approve: false })}>Reject</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}
                </>
            )}
        </>
    );
};

export default Approvals;
