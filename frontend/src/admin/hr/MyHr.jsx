import { useAdminData } from '../useAdminData';
import { PageTitle, Spinner, ErrorNote } from '../AdminUi';
import LeavePanel from './LeavePanel';
import Payslips from '../pay/Payslips';
import { MyClaims } from '../fin/Claims';
import AttendancePanel from './AttendancePanel';
import Celebrations from './Celebrations';
import MyYear from './MyYear';
import { PrivateDetails, Documents } from './Documents';
import { HR, PRIVATE_LABELS, showDay } from './shared';

const Profile = ({ id }) => {
    const { data, error, reload } = useAdminData(`${HR}/employees/${id}`);
    const setup = useAdminData(`${HR}/setup`).data?.data;
    if (!data) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
    const e = data.data;
    const holidays = (setup?.holidays || []).filter((h) => h.branch === e.branch && h.date >= new Date().toISOString().slice(0, 10)).slice(0, 8);

    return (
        <>
            <Payslips name={e.name} code={e.code} />
            <Celebrations />
            <MyYear />
            <section className="adm-card">
                <h2>My profile</h2>
                <dl className="hr-facts">
                    <div><dt>Employee code</dt><dd>{e.code}</dd></div>
                    <div><dt>Designation</dt><dd>{e.designation || '–'}</dd></div>
                    <div><dt>Department</dt><dd>{e.department || '–'}</dd></div>
                    <div><dt>Reports to</dt><dd>{e.reportsTo || '–'}</dd></div>
                    <div><dt>Joined</dt><dd>{showDay(e.joinedOn)}</dd></div>
                    <div><dt>Phone</dt><dd>{e.phone || '–'}</dd></div>
                </dl>
                <p className="adm-muted">Ask HR to correct anything that is wrong.</p>
                {holidays.length > 0 && (
                    <>
                        <h3>Coming holidays</h3>
                        <ul>{holidays.map((h) => <li key={h._id}>{showDay(h.date)}: {h.name}</li>)}</ul>
                    </>
                )}
            </section>
            <PrivateDetails employee={e} canEdit={false} labels={PRIVATE_LABELS} onSaved={reload} />
            <Documents employee={e} documents={data.documents || []} canEdit={false} onChanged={reload} />
        </>
    );
};

const MyHr = () => {
    // The first leave summary request tells us which employee record is ours.
    const { data, error } = useAdminData(`${HR}/me`);
    return (
        <>
            <PageTitle title="My HR" sub="Check in, apply for leave and see your own records." />
            {!data ? (error ? <ErrorNote>{error}</ErrorNote> : <Spinner />) : (
                <>
                    <AttendancePanel />
                    <LeavePanel />
                    <MyClaims />
                    <Profile id={data.data._id} />
                </>
            )}
        </>
    );
};

export default MyHr;
