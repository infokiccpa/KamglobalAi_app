import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote } from '../AdminUi';
import EmployeeForm from './EmployeeForm';
import Checklist from './Checklist';
import EmailBox from '../core/EmailBox';
import LeavePanel from './LeavePanel';
import AttendancePanel from './AttendancePanel';
import { PrivateDetails, Documents } from './Documents';
import { HR, PRIVATE_LABELS } from './shared';

const EmployeeDetail = ({ user }) => {
    const { id } = useParams();
    const { data, error, stale, reload } = useAdminData(`${HR}/employees/${id}`);
    const meta = useAdminData(`${HR}/meta`).data?.data;
    const [saved, setSaved] = useState(0);
    const view = data || (stale?.data?._id === id ? stale : null);
    if (!view) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;

    const employee = view.data;
    const canEdit = can(user, 'hrm', 'write');
    const canPrivate = canEdit && can(user, 'hrm', 'sensitive');
    // Your own leave and attendance are changed by someone else.
    const others = canEdit && !view.own;

    const save = async (body) => {
        await adminRequest(`${HR}/employees/${id}`, { method: 'PATCH', body });
        setSaved((n) => n + 1);
        reload();
    };

    return (
        <>
            <p><Link to="/admin/hr/employees">← All employees</Link></p>
            <PageTitle title={employee.name} sub={`${employee.code}${employee.designation ? ` · ${employee.designation}` : ''}${employee.reportsTo ? ` · reports to ${employee.reportsTo}` : ''}`} />
            {canEdit && !view.own && <p><Link to={`/admin/hr/employees/${id}/offer`}>Make offer letter</Link></p>}
            {saved > 0 && <p className="adm-success" role="status">Saved.</p>}
            {canEdit && meta && <EmployeeForm key={saved} employee={employee} meta={meta} onSave={save} />}
            {view.checklist && <Checklist employeeId={id} steps={view.checklist} onChanged={reload} />}
            {view.documents && (
                <>
                    <PrivateDetails employee={employee} canEdit={canPrivate} labels={PRIVATE_LABELS} onSaved={reload} />
                    <Documents employee={employee} documents={view.documents} canEdit={canPrivate} onChanged={reload} />
                </>
            )}
            {canEdit && !view.own && <EmailBox key={id} type="employee" id={id} />}
            <LeavePanel employeeId={id} canApply={canEdit} canCancel={canEdit} canAdjust={others} />
            <AttendancePanel employeeId={id} canMark={others} />
        </>
    );
};

export default EmployeeDetail;
