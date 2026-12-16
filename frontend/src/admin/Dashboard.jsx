import { Link } from 'react-router-dom';
import { Plus, UserRound, FileText, Building2 } from 'lucide-react';
import { useAdminData } from './useAdminData';
import { can, canEdit, isSuperAdmin } from './session';
import { PageTitle, Spinner, ErrorNote, Badge } from './AdminUi';
import { Columns, Bars } from './charts';
import { APP_STATUSES, formatDate } from './format';
import { amt } from './fin/shared';
import { showDay } from './hr/shared';

const monthName = (month) => new Date(`${month}-01T00:00:00`).toLocaleString('en', { month: 'short' });
const dayName = (date) => new Date(`${date}T00:00:00`).toLocaleString('en', { day: 'numeric', month: 'short' });

const Stat = ({ label, value, to, note }) => {
    const inner = <><small>{label}</small><strong>{value}</strong>{note && <small>{note}</small>}</>;
    return to ? <Link className="adm-stat-box" to={to}>{inner}</Link> : <div className="adm-stat-box">{inner}</div>;
};
const Card = ({ title, children }) => <section className="adm-card"><h2>{title}</h2>{children}</section>;

const Tasks = ({ tasks }) => (
    <Card title="Needs your attention">
        {tasks.length === 0 ? <p className="adm-muted">Nothing is waiting for you.</p> : (
            <ul className="dash-tasks">
                {tasks.map((t) => <li key={t.label}><Link to={t.to}>{t.label}<strong>{t.count}</strong></Link></li>)}
            </ul>
        )}
    </Card>
);

const Mine = ({ me }) => (
    <>
        <h2 className="dash-section">My work</h2>
        <div className="adm-stats-row">
            <Stat to="/admin/me" label="Attendance today" value={me.attendance.in ? me.attendance.in : 'Not in'} note={me.attendance.out ? `Out at ${me.attendance.out}` : me.attendance.in ? 'Checked in' : 'Check in under My HR'} />
            <Stat to="/admin/me" label="Leave awaiting approval" value={me.leaveWaiting} />
            <Stat to="/admin/me" label="Expense claims open" value={me.claims} />
            <Stat to="/admin/timesheets" label="Hours this month" value={me.hours} />
            <Stat to="/admin/reviews" label="Reviews to fill in" value={me.reviews} />
            {me.payslip && <Stat to="/admin/me" label={`Net pay ${monthName(me.payslip.month)}`} value={amt(me.payslip.net, me.payslip.currency)} />}
            {me.assets > 0 && <Stat label="Assets with me" value={me.assets} />}
        </div>
        {(me.leave.length > 0 || me.training.length > 0) && (
            <div className="dash-grid">
                {me.leave.length > 0 && <Card title="Leave left this year (days)"><Bars rows={me.leave.map((l) => ({ label: l.type, value: l.left }))} /></Card>}
                {me.training.length > 0 && (
                    <Card title="Coming training">
                        <ul className="adm-notes">{me.training.map((t) => <li key={t._id}><p>{t.title}</p><small>{showDay(t.date)}</small></li>)}</ul>
                    </Card>
                )}
            </div>
        )}
    </>
);

const Money = ({ money }) => (
    <>
        <h2 className="dash-section">Money</h2>
        <div className="adm-stats-row">
            <Stat to="/admin/fin/documents" label="Invoiced this month" value={amt(money.combined.invoiced, money.base)} note="before tax" />
            <Stat to="/admin/fin" label="To receive" value={amt(money.combined.receivable, money.base)} />
            <Stat to="/admin/fin/bills" label="To pay vendors" value={amt(money.combined.payable, money.base)} />
            <Stat label="Last payroll cost" value={amt(money.combined.salaries, money.base)} />
        </div>
        <p className="adm-muted">All offices together, in {money.base}.{money.missing.length > 0 && ` ${money.missing.join(', ')} is left out for want of an exchange rate.`}</p>
        <div className="dash-grid">
            <Card title="Invoiced, received and paid out, last 6 months">
                <Columns title="Month" rows={money.trend.map((t) => ({ ...t, label: monthName(t.month) }))} series={[{ key: 'invoiced', name: 'Invoiced' }, { key: 'received', name: 'Received' }, { key: 'paid', name: 'Paid out' }]} format={(v) => amt(v, money.base)} />
            </Card>
            <Card title="Age of money to receive"><Bars rows={money.ageing.map((a) => ({ label: a.name, value: a.amount }))} format={(v) => amt(v, money.base)} /></Card>
            <Card title="Spending by category, last 6 months"><Bars rows={money.expenses.map((e) => ({ label: e.name, value: e.amount }))} format={(v) => amt(v, money.base)} /></Card>
            {money.rows.length > 1 && (
                <Card title="By currency">
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead><tr><th scope="col">Currency</th><th scope="col">Invoiced</th><th scope="col">To receive</th><th scope="col">To pay</th></tr></thead>
                            <tbody>{money.rows.map((r) => <tr key={r.currency}><td className="adm-strong">{r.currency}</td><td>{amt(r.invoiced, r.currency)}</td><td>{amt(r.receivable, r.currency)}</td><td>{amt(r.payable, r.currency)}</td></tr>)}</tbody>
                        </table>
                    </div>
                </Card>
            )}
        </div>
    </>
);

const Sales = ({ sales }) => {
    const won = sales.wonByMonth.at(-1);
    return (
        <>
            <h2 className="dash-section">Sales</h2>
            <div className="adm-stats-row">
                <Stat to="/admin/crm/leads" label="Leads" value={sales.total} />
                <Stat to="/admin/crm/followups?when=overdue" label="Overdue follow-ups" value={sales.overdue} />
                <Stat to="/admin/crm/deals" label="Deals this month" value={won.deals} note={amt(won.value, sales.base)} />
                <Stat to="/admin/crm/targets" label="Target reached" value={sales.target ? `${Math.round((won.value / sales.target) * 100)}%` : '–'} note={sales.target ? `of ${amt(sales.target, sales.base)}` : 'No target set'} />
            </div>
            <div className="dash-grid">
                <Card title="Leads by stage"><Bars rows={sales.stages.map((s) => ({ label: s.stage, value: s.count }))} /></Card>
                <Card title={`Deal value by month (${sales.base})`}>
                    <Columns title="Month" rows={sales.wonByMonth.map((m) => ({ ...m, label: monthName(m.month) }))} series={[{ key: 'value', name: 'Deal value' }]} format={(v) => amt(v, sales.base)} />
                </Card>
                <Card title="Where leads come from"><Bars rows={sales.sources.map((s) => ({ label: s.name, value: s.count }))} /></Card>
                {sales.rows.length > 0 && (
                    <Card title="Pipeline by currency">
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead><tr><th scope="col">Currency</th><th scope="col">Open</th><th scope="col">Open value</th><th scope="col">Won</th><th scope="col">Won value</th></tr></thead>
                                <tbody>{sales.rows.map((r) => <tr key={r.currency}><td className="adm-strong">{r.currency}</td><td>{r.open}</td><td>{amt(r.openValue, r.currency)}</td><td>{r.won}</td><td>{amt(r.wonValue, r.currency)}</td></tr>)}</tbody>
                            </table>
                        </div>
                    </Card>
                )}
            </div>
        </>
    );
};

const People = ({ hr }) => (
    <>
        <h2 className="dash-section">People</h2>
        <div className="adm-stats-row">
            <Stat to="/admin/hr/employees" label="Employees" value={hr.branches.reduce((t, b) => t + b.headcount, 0)} />
            <Stat to="/admin/hr/attendance" label="Present today" value={hr.branches.reduce((t, b) => t + b.present, 0)} />
            <Stat to="/admin/hr/attendance" label="On leave today" value={hr.branches.reduce((t, b) => t + b.onLeave, 0)} />
            {hr.expiring !== null && <Stat label="Documents expiring in 30 days" value={hr.expiring} />}
            <Stat label="Open job openings" value={hr.openJobs} />
        </div>
        <div className="dash-grid">
            <Card title="Offices today">
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Office</th><th scope="col">People</th><th scope="col">Present</th><th scope="col">On leave</th><th scope="col">Not checked in</th></tr></thead>
                        <tbody>
                            {hr.branches.map((b) => (
                                <tr key={b.branch}>
                                    <td className="adm-strong">{b.branch}{b.off && <span className="adm-sub">Day off today</span>}</td>
                                    <td>{b.headcount}</td><td>{b.present}</td><td>{b.onLeave}</td>
                                    <td>{b.notIn.length || '–'}{b.notIn.length > 0 && <span className="adm-sub">{b.notIn.slice(0, 6).join(', ')}{b.notIn.length > 6 && ' …'}</span>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
            <Card title="Present, last 14 days">
                <Columns title="Day" rows={hr.attendance.map((a) => ({ label: dayName(a.date), short: a.date.slice(8), present: a.present }))} series={[{ key: 'present', name: 'Present' }]} />
            </Card>
            <Card title="People by department"><Bars rows={hr.departments.map((d) => ({ label: d.name, value: d.count }))} /></Card>
        </div>
    </>
);

const Website = ({ recruit, enquiries, content, user }) => (
    <>
        <h2 className="dash-section">Recruitment and website</h2>
        <div className="adm-stats-row">
            {recruit && <Stat to="/admin/jobs?status=published" label="Open jobs" value={recruit.openJobs} note={`${recruit.draftJobs} draft`} />}
            {recruit && <Stat to="/admin/applications" label="All applications" value={Object.values(recruit.byStatus).reduce((t, n) => t + n, 0)} />}
            {enquiries && <Stat to="/admin/enquiries?status=new" label="New enquiries" value={enquiries.new} />}
            {content && <Stat to="/admin/resources" label="Resources" value={content.resources} />}
            {content && <Stat to="/admin/articles" label="Articles" value={content.articles} />}
            {content && <Stat to="/admin/ads" label="Ads" value={content.ads} />}
        </div>
        <div className="dash-grid">
            {recruit && (
                <Card title="Applications by week">
                    <Columns title="Week of" rows={recruit.weekly.map((w) => ({ label: dayName(w.week), count: w.count }))} series={[{ key: 'count', name: 'Applications' }]} />
                </Card>
            )}
            {recruit && <Card title="Applications by status"><Bars rows={APP_STATUSES.map((s) => ({ label: s.label, value: recruit.byStatus[s.value] || 0 }))} /></Card>}
            {enquiries && can(user, 'enquiries') && (
                <Card title="Enquiries by week">
                    <Columns title="Week of" rows={enquiries.weekly.map((w) => ({ label: dayName(w.week), count: w.count }))} series={[{ key: 'count', name: 'Enquiries' }]} />
                </Card>
            )}
            {recruit && (
                <Card title="Latest applications">
                    {recruit.recent.length === 0 ? <p className="adm-muted">No applications yet.</p> : (
                        <ul className="adm-list">
                            {recruit.recent.map((a) => (
                                <li key={a._id}>
                                    <Link to={`/admin/applications/${a._id}`}><strong>{a.firstName} {a.lastName}</strong><span>{a.position}</span></Link>
                                    <Badge value={a.status} label={APP_STATUSES.find((x) => x.value === a.status)?.label} />
                                    <time dateTime={a.appliedAt}>{formatDate(a.appliedAt)}</time>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            )}
        </div>
    </>
);

const Notices = () => {
    const { data } = useAdminData('/api/admin/core/announcements');
    const today = new Date().toISOString().slice(0, 10);
    const latest = (data?.data || []).filter((a) => !a.until || a.until >= today).slice(0, 3);
    if (!latest.length) return null;
    return (
        <section className="adm-card">
            <h2>Announcements</h2>
            {latest.map((a) => <p className="adm-notice-line" key={a._id}><strong>{a.title}</strong> {a.body}</p>)}
            <p><Link to="/admin/announcements">All announcements</Link></p>
        </section>
    );
};

const Dashboard = ({ user }) => {
    const { data, error } = useAdminData('/api/admin/core/dashboard');
    const view = data?.data;

    const actions = [
        can(user, 'self') && { to: '/admin/me', icon: UserRound, text: 'My HR' },
        can(user, 'crm', 'write') && { to: '/admin/crm/leads', icon: Building2, text: 'Leads' },
        can(user, 'fin', 'write') && { to: '/admin/fin/documents', icon: FileText, text: 'Quotes & invoices' },
        canEdit(user) && { to: '/admin/jobs/new', icon: Plus, text: 'Post a job' },
    ].filter(Boolean);

    return (
        <>
            <PageTitle
                title={`Welcome, ${user.name.split(' ')[0]}`}
                sub="What is waiting for you, and how things stand today."
                actions={actions.map(({ to, icon: Icon, text }) => <Link key={to} to={to} className="adm-btn"><Icon size={16} aria-hidden="true" /> {text}</Link>)}
            />
            <ErrorNote>{error}</ErrorNote>
            <Notices />
            {!view ? !error && <Spinner /> : (
                <>
                    <Tasks tasks={view.tasks} />
                    {view.me && <Mine me={view.me} />}
                    {view.money && <Money money={view.money} />}
                    {view.sales && <Sales sales={view.sales} />}
                    {view.hr && <People hr={view.hr} />}
                    {(view.recruit || view.enquiries || view.content) && <Website recruit={view.recruit} enquiries={view.enquiries} content={view.content} user={user} />}
                    {view.system && isSuperAdmin(user) && (
                        <>
                            <h2 className="dash-section">System</h2>
                            <div className="adm-stats-row">
                                <Stat to="/admin/users" label="Active users" value={view.system.users} />
                                <Stat to="/admin/email" label="Emails sent, 7 days" value={view.system.sent} />
                                <Stat to="/admin/email" label="Emails not sent, 7 days" value={view.system.failed} />
                            </div>
                        </>
                    )}
                </>
            )}
        </>
    );
};

export default Dashboard;
