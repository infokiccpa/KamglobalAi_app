import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Badge, Empty } from '../AdminUi';
import { label } from '../crm/shared';
import EmployeeForm from './EmployeeForm';
import ImportBox from '../ImportBox';
import { HR, showDay } from './shared';

const Expiring = () => {
    const { data } = useAdminData(`${HR}/expiring`);
    const items = data?.data || [];
    if (!items.length) return null;
    return (
        <section className="adm-card">
            <h2>Documents expired or expiring within 60 days</h2>
            <ul>
                {items.map((d) => (
                    <li key={d._id}>
                        <Link to={`/admin/hr/employees/${d.employee._id}`}>{d.employee.name}</Link>: {d.title}, {d.expired ? 'expired' : 'expires'} {showDay(d.expiresOn)}
                    </li>
                ))}
            </ul>
        </section>
    );
};

const Employees = ({ user }) => {
    const [status, setStatus] = useState('active');
    const [branch, setBranch] = useState('');
    const [adding, setAdding] = useState(false);
    const navigate = useNavigate();
    const meta = useAdminData(`${HR}/meta`).data?.data;
    const { data, error, loading, stale, reload } = useAdminData(`${HR}/employees?status=${status}&branch=${branch}`);
    const employees = (data || stale)?.data || [];
    const branchName = (id) => meta?.branches.find((b) => b._id === id)?.name || '';

    const create = async (body) => {
        const res = await adminRequest(`${HR}/employees`, { body });
        navigate(`/admin/hr/employees/${res.data._id}`);
    };

    return (
        <>
            <PageTitle
                title="Employees"
                sub="The people you employ. A login account is optional and only needed for self service."
                actions={can(user, 'hrm', 'write') && !adding && <button type="button" className="adm-btn adm-btn--primary" onClick={() => setAdding(true)}>Add employee</button>}
            />
            {adding && meta && <EmployeeForm meta={meta} onSave={create} onCancel={() => setAdding(false)} submitLabel="Create employee" />}
            {can(user, 'hrm', 'write') && (
                <ImportBox
                    title="Import employees" hint="Branch is its code or name. Type is full_time, contract, intern or part_time. Names already in the branch are left out."
                    columns={['name', 'branch', 'department', 'designation', 'joinedon', 'workemail', 'phone', 'type']}
                    sample={['Asha Rao', meta?.branches[0]?.name || 'India', 'Sales', 'Executive', '2025-04-01', 'asha@example.com', '', 'full_time']}
                    path={`${HR}/employees/import`} onDone={reload}
                />
            )}
            {can(user, 'hrm', 'sensitive') && <Expiring />}
            <div className="adm-filters">
                <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)}>
                    <option value="">All branches</option>
                    {meta?.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
                <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="">Any status</option>
                    {meta?.statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </select>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {loading && !employees.length ? <Spinner /> : !employees.length ? <Empty title="No employees yet">Add the first one with the button above.</Empty> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr><th scope="col">Employee</th><th scope="col">Job</th><th scope="col">Branch</th><th scope="col">Reports to</th><th scope="col">Status</th></tr>
                        </thead>
                        <tbody>
                            {employees.map((e) => (
                                <tr key={e._id}>
                                    <td><Link className="adm-strong" to={`/admin/hr/employees/${e._id}`}>{e.name}</Link><span className="adm-sub">{e.code}</span></td>
                                    <td>{e.designation || '–'}<span className="adm-sub">{e.department}</span></td>
                                    <td>{branchName(e.branch)}</td>
                                    <td>{e.reportsTo || '–'}</td>
                                    <td><Badge value={e.status === 'exited' ? 'inactive' : e.status === 'notice' ? 'pending' : 'active'} label={label(e.status)} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Employees;
