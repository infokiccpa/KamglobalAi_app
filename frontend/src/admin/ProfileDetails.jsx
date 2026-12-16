import { useAdminData } from './useAdminData';
import { Spinner, ErrorNote, Avatar } from './AdminUi';
import PhotoPicker from './PhotoPicker';
import { formatDate } from './format';
import { showDay } from './hr/shared';
import './hr/hr.css';

const words = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ') : '');

const Facts = ({ title, rows, note }) => (
    <section className="adm-card">
        <h2>{title}</h2>
        <dl className="hr-facts">{rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value || '–'}</dd></div>)}</dl>
        {note && <p className="adm-muted">{note}</p>}
    </section>
);

const ProfileDetails = ({ user, role }) => {
    const { data, error } = useAdminData('/api/auth/profile');
    const view = data?.data;
    const e = view?.employee;

    return (
        <>
            <section className="adm-card adm-profile">
                <Avatar user={user} />
                <div>
                    <h2>{user.name}</h2>
                    <p>{e?.designation ? `${e.designation} · ${role}` : role}</p>
                    <p>{user.email}</p>
                    <PhotoPicker user={user} />
                </div>
            </section>
            <ErrorNote>{error}</ErrorNote>
            {!view ? !error && <Spinner /> : (
                <>
                    <Facts title="Account" rows={[
                        ['Role', role],
                        ['Branch', view.account.branch],
                        ['Reports to', view.account.reportsTo],
                        ['Account created', formatDate(view.account.createdAt)],
                        ['Last sign-in', view.account.lastLoginAt && formatDate(view.account.lastLoginAt, true)],
                        ['Password changed', view.account.passwordChangedAt && formatDate(view.account.passwordChangedAt)],
                    ]} />
                    {e && (
                        <>
                            <Facts title="Employment" rows={[
                                ['Employee code', e.code],
                                ['Designation', e.designation],
                                ['Department', e.department],
                                ['Employment type', words(e.type)],
                                ['Status', words(e.status)],
                                ['Joined', e.joinedOn && showDay(e.joinedOn)],
                            ]} />
                            <Facts title="Contact details" note="Ask HR to correct anything that is wrong." rows={[
                                ['Work email', e.workEmail],
                                ['Personal email', e.personalEmail],
                                ['Phone', e.phone],
                                ['Date of birth', e.dob && showDay(e.dob)],
                                ['Address', e.address],
                                ['Emergency contact', [e.emergencyName, e.emergencyRelation].filter(Boolean).join(', ')],
                                ['Emergency phone', e.emergencyPhone],
                            ]} />
                        </>
                    )}
                </>
            )}
        </>
    );
};

export default ProfileDetails;
