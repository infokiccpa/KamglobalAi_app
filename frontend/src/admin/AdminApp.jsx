import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate, Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { LayoutDashboard, Briefcase, Inbox, MessageSquare, Users, KeyRound, LogOut, Menu, X, ExternalLink, FolderOpen, Newspaper, Megaphone, Target, Building2, Kanban, AlarmClock, Handshake, Settings2, Landmark, History, UserRound, IdCard, CheckSquare, CalendarDays, SlidersHorizontal, PieChart, FileText, Contact, Network, ReceiptText, Wallet, Cog } from 'lucide-react';
import { useSession, clearSession, saveSession, adminRequest, isSuperAdmin, can, roleLabel, isCrmOnly, isCurrent } from './session';
import AdminLogin from './AdminLogin';
import Dashboard from './Dashboard';
import JobsAdmin from './JobsAdmin';
import JobEditor from './JobEditor';
import ApplicationsAdmin from './ApplicationsAdmin';
import ApplicationDetail from './ApplicationDetail';
import EnquiriesAdmin from './EnquiriesAdmin';
import UsersAdmin from './UsersAdmin';
import ResourcesAdmin from './ResourcesAdmin';
import PostsAdmin from './PostsAdmin';
import AdsAdmin from './AdsAdmin';
import AccountAdmin from './AccountAdmin';
import CrmOverview from './crm/Overview';
import CrmLeads from './crm/Leads';
import CrmLeadDetail from './crm/LeadDetail';
import CrmPipeline from './crm/Pipeline';
import CrmDeals from './crm/Deals';
import CrmSettings from './crm/Settings';
import Branches from './core/Branches';
import AuditLog from './core/AuditLog';
import MyHr from './hr/MyHr';
import Employees from './hr/Employees';
import EmployeeDetail from './hr/EmployeeDetail';
import Approvals from './hr/Approvals';
import Register from './hr/Register';
import HrSettings from './hr/HrSettings';
import OrgChart from './hr/OrgChart';
import OfferLetter from './hr/OfferLetter';
import FinOverview from './fin/Overview';
import FinDocuments from './fin/Documents';
import FinDocumentView from './fin/DocumentView';
import FinParties from './fin/Parties';
import FinBills from './fin/Bills';
import { Claims as FinClaims } from './fin/Claims';
import FinSettings from './fin/FinSettings';
import './admin.css';
import './crm/crm.css';
import './hr/hr.css';
import './fin/fin.css';

const NAV = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, staffOnly: true },
    { to: '/admin/me', label: 'My HR', icon: UserRound, area: 'self' },
    { to: '/admin/jobs', label: 'Job openings', icon: Briefcase, area: 'jobs' },
    { to: '/admin/applications', label: 'Applications', icon: Inbox, area: 'applications' },
    { to: '/admin/enquiries', label: 'Enquiries', icon: MessageSquare, area: 'enquiries' },
    { to: '/admin/crm', label: 'CRM overview', icon: Target, area: 'crm', end: true },
    { to: '/admin/crm/leads', label: 'Leads', icon: Building2, area: 'crm' },
    { to: '/admin/crm/pipeline', label: 'Sales pipeline', icon: Kanban, area: 'crm' },
    { to: '/admin/crm/followups', label: 'Follow-ups', icon: AlarmClock, area: 'crm' },
    { to: '/admin/crm/deals', label: 'Deals', icon: Handshake, area: 'crm' },
    { to: '/admin/crm/settings', label: 'CRM settings', icon: Settings2, superOnly: true },
    { to: '/admin/hr/employees', label: 'Employees', icon: IdCard, area: 'hrm' },
    { to: '/admin/hr/org', label: 'Org chart', icon: Network, area: 'hrm' },
    { to: '/admin/hr/approvals', label: 'Approvals', icon: CheckSquare, area: 'hrm', level: 'approve' },
    { to: '/admin/hr/attendance', label: 'Attendance', icon: CalendarDays, area: 'hrm' },
    { to: '/admin/hr/settings', label: 'HR settings', icon: SlidersHorizontal, area: 'hrm', level: 'write' },
    { to: '/admin/fin', label: 'Finance overview', icon: PieChart, area: 'fin', end: true },
    { to: '/admin/fin/documents', label: 'Quotes & invoices', icon: FileText, area: 'fin' },
    { to: '/admin/fin/parties', label: 'Customers & vendors', icon: Contact, area: 'fin' },
    { to: '/admin/fin/bills', label: 'Vendor bills', icon: ReceiptText, area: 'fin' },
    { to: '/admin/fin/claims', label: 'Expense claims', icon: Wallet, area: 'fin' },
    { to: '/admin/fin/settings', label: 'Finance settings', icon: Cog, area: 'fin', level: 'approve' },
    { to: '/admin/resources', label: 'Resources', icon: FolderOpen, area: 'resources' },
    { to: '/admin/articles', label: 'Articles', icon: Newspaper, area: 'resources' },
    { to: '/admin/ads', label: 'Ads', icon: Megaphone, area: 'resources' },
    { to: '/admin/users', label: 'Users & access', icon: Users, superOnly: true },
    { to: '/admin/branches', label: 'Branches', icon: Landmark, superOnly: true },
    { to: '/admin/audit', label: 'Audit log', icon: History, area: 'audit' },
    { to: '/admin/account', label: 'My account', icon: KeyRound },
];

const AdminShell = ({ session }) => {
    const { user } = session;
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();
    const locked = Boolean(user.mustEnableTwoFactor);

    useEffect(() => {
        adminRequest('/api/auth/me')
            .then((res) => isCurrent(session.token) && saveSession({ ...session, user: res.user }))
            .catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className={`adm${open ? ' adm--nav-open' : ''}`}>
            <aside className="adm-side" aria-label="Admin navigation">
                <div className="adm-brand">
                    <img src="/logo.png?v=7" alt="" width="558" height="320" />
                    <span>KAM Global <small>Admin</small></span>
                    <button type="button" className="adm-nav-close" aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button>
                </div>
                <nav>
                    {NAV.filter((n) => (!locked || n.to === '/admin/account') && (!n.staffOnly || !isCrmOnly(user)) && (!n.superOnly || isSuperAdmin(user)) && (!n.area || can(user, n.area, n.level))).map(({ to, label, icon: Icon, end }) => (
                        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}>
                            <Icon size={18} aria-hidden="true" /> {label}
                        </NavLink>
                    ))}
                </nav>
                <div className="adm-side-foot">
                    <Link to="/" target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden="true" /> View website</Link>
                </div>
            </aside>
            <div className="adm-main">
                <div className="adm-topbar">
                    <button type="button" className="adm-nav-open" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
                    <div className="adm-user">
                        <span className="adm-avatar" aria-hidden="true">{user.name?.[0]?.toUpperCase() || 'A'}</span>
                        <span>
                            <strong>{user.name}</strong>
                            <small>{roleLabel(user)}</small>
                        </span>
                    </div>
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={clearSession}>
                        <LogOut size={16} aria-hidden="true" /> Sign out
                    </button>
                </div>
                <div className="adm-content">
                    {locked && pathname !== '/admin/account' ? <Navigate to="/admin/account" replace /> : (
                        <Routes>
                            <Route index element={isCrmOnly(user) ? <Navigate to={can(user, 'self') ? '/admin/me' : can(user, 'fin') ? '/admin/fin' : can(user, 'crm') ? '/admin/crm' : can(user, 'hrm') ? '/admin/hr/employees' : '/admin/account'} replace /> : <Dashboard user={user} />} />
                            <Route path="jobs" element={<JobsAdmin user={user} />} />
                            <Route path="jobs/new" element={<JobEditor user={user} />} />
                            <Route path="jobs/:id" element={<JobEditor user={user} />} />
                            <Route path="applications" element={can(user, 'applications') ? <ApplicationsAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="applications/:id" element={can(user, 'applications') ? <ApplicationDetail user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="enquiries" element={can(user, 'enquiries') ? <EnquiriesAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm" element={can(user, 'crm') ? <CrmOverview /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/leads" element={can(user, 'crm') ? <CrmLeads key="leads" user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/leads/:id" element={can(user, 'crm') ? <CrmLeadDetail user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/followups" element={can(user, 'crm') ? <CrmLeads key="followups" user={user} followups /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/pipeline" element={can(user, 'crm') ? <CrmPipeline user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/deals" element={can(user, 'crm') ? <CrmDeals user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/settings" element={isSuperAdmin(user) ? <CrmSettings /> : <Navigate to="/admin" replace />} />
                            <Route path="resources" element={can(user, 'resources') ? <ResourcesAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="articles" element={can(user, 'resources') ? <PostsAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="ads" element={can(user, 'resources') ? <AdsAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="users" element={isSuperAdmin(user) ? <UsersAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="me" element={can(user, 'self') ? <MyHr /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/employees" element={can(user, 'hrm') ? <Employees user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/employees/:id" element={can(user, 'hrm') ? <EmployeeDetail user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/employees/:id/offer" element={can(user, 'hrm', 'write') ? <OfferLetter /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/org" element={can(user, 'hrm') ? <OrgChart /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/approvals" element={can(user, 'hrm', 'approve') ? <Approvals /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/attendance" element={can(user, 'hrm') ? <Register /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/settings" element={can(user, 'hrm', 'write') ? <HrSettings user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin" element={can(user, 'fin') ? <FinOverview user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/documents" element={can(user, 'fin') ? <FinDocuments user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/documents/:id" element={can(user, 'fin') ? <FinDocumentView user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/parties" element={can(user, 'fin') ? <FinParties user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/bills" element={can(user, 'fin') ? <FinBills user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/claims" element={can(user, 'fin') ? <FinClaims /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/settings" element={can(user, 'fin', 'approve') ? <FinSettings user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="branches" element={isSuperAdmin(user) ? <Branches /> : <Navigate to="/admin" replace />} />
                            <Route path="audit" element={can(user, 'audit') ? <AuditLog /> : <Navigate to="/admin" replace />} />
                            <Route path="account" element={<AccountAdmin user={user} />} />
                            <Route path="login" element={<Navigate to="/admin" replace />} />
                            <Route path="*" element={<Navigate to="/admin" replace />} />
                        </Routes>
                    )}
                </div>
            </div>
            {open && <button type="button" className="adm-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}
        </div>
    );
};

const AdminApp = () => {
    const session = useSession();
    return (
        <>
            <Helmet>
                <title>Admin | KAM Global</title>
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>
            {session?.token ? <AdminShell session={session} /> : <AdminLogin />}
        </>
    );
};

export default AdminApp;
