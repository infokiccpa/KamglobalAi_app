import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty } from '../AdminUi';
import AttendanceImport from './AttendanceImport';
import { useSession, can } from '../session';
import { HR, MARK_LABELS, thisMonth } from './shared';

const Register = () => {
    const [month, setMonth] = useState(thisMonth);
    const [branch, setBranch] = useState('');
    const [actionError, setActionError] = useState('');
    const branches = useAdminData(`${HR}/meta`).data?.data?.branches || [];
    const query = `month=${month}&branch=${branch}`;
    const { data, error, loading, stale } = useAdminData(`${HR}/register?${query}`);
    const view = (data || stale)?.data;

    const exportCsv = async () => {
        setActionError('');
        try {
            await downloadFile(`${HR}/register/export?${query}`, `attendance-${month}.csv`);
        } catch (err) {
            setActionError(err.message);
        }
    };

    const session = useSession();
    return (
        <>
            <PageTitle
                title="Attendance register"
                sub={Object.entries(MARK_LABELS).map(([mark, text]) => `${mark} ${text}`).join(' · ')}
                actions={<button type="button" className="adm-btn" onClick={exportCsv}>Export CSV</button>}
            />
            <div className="adm-filters">
                <input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} />
                <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)}>
                    <option value="">All branches</option>
                    {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
            </div>
            <ErrorNote>{error || actionError}</ErrorNote>
            {loading && !view ? <Spinner /> : view && !view.rows.length ? <Empty title="No employees to show" /> : view && (
                <div className="adm-table-wrap">
                    <table className="adm-table hr-register">
                        <thead>
                            <tr>
                                <th scope="col">Employee</th>
                                {view.days.map((d) => <th key={d} scope="col">{Number(d.slice(8))}</th>)}
                                <th scope="col">Present</th><th scope="col">Leave</th><th scope="col">Absent</th><th scope="col">Late</th>
                            </tr>
                        </thead>
                        <tbody>
                            {view.rows.map((r) => (
                                <tr key={r._id}>
                                    <th scope="row"><Link to={`/admin/hr/employees/${r._id}`}>{r.name}</Link></th>
                                    {r.marks.map((mark, i) => <td key={view.days[i]} className={mark === 'A' ? 'hr-absent' : undefined}>{mark}</td>)}
                                    <td>{r.present}</td><td>{r.leave}</td><td>{r.absent}</td><td>{r.late}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {can(session?.user, 'hrm', 'write') && <AttendanceImport />}
        </>
    );
};

export default Register;
