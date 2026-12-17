import { useLogo } from '../lib/siteContent';
import { roleSlug, toExternal, toInternal } from '../lib/adminPaths';
import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate, Link, useLocation } from './router';
import { Helmet } from 'react-helmet-async';
import { LayoutDashboard, Briefcase, Inbox, MessageSquare, Users, LogOut, Menu, X, ExternalLink, FolderOpen, Newspaper, Megaphone, Target, Building2, Kanban, AlarmClock, Handshake, Settings2, Landmark, History, UserRound, IdCard, CheckSquare, CalendarDays, SlidersHorizontal, PieChart, FileText, Contact, Network, FileSignature, Gauge, Banknote, Laptop, Star, GraduationCap, Clock, DoorOpen, Goal, Scale, PiggyBank, BookOpen, Send, ReceiptText, Wallet, Cog, ChevronDown, Globe, UserCheck, ShieldCheck, HandCoins, FilePenLine, CalendarClock, Timer, Mail, ScrollText, TriangleAlert, LifeBuoy, UserCheck2, IdCardLanyard, FileSpreadsheet, ChartNoAxesCombined, Package, Sparkles, MessagesSquare, UsersRound } from 'lucide-react';
import { useSession, clearSession, saveSession, adminRequest, isSuperAdmin, can, roleLabel, isCrmOnly, isCurrent } from './session';
import AdminLogin from './AdminLogin';
import { Avatar } from './AdminUi';
import Dashboard from './Dashboard';
import JobsAdmin from './JobsAdmin';
import JobEditor from './JobEditor';
import ApplicationsAdmin from './ApplicationsAdmin';
import ApplicationDetail from './ApplicationDetail';
import HiringBoard from './recruit/HiringBoard';
import MyInterviews from './recruit/MyInterviews';
import Reports from './recruit/Reports';
import SiteContent from './SiteContent';
import Requisitions from './recruit/Requisitions';
import Referrals from './recruit/Referrals';
import PublicOffer from './recruit/PublicOffer';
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
import CrmContracts from './crm/Contracts';
import Notifications from './core/Notifications';
import SearchBox from './core/SearchBox';
import Announcements from './core/Announcements';
import FinAdvances from './fin/Advances';
import PayLoans from './pay/Loans';
import EmailAdmin from './core/EmailAdmin';
import Payroll from './pay/Payroll';
import PayRun from './pay/Run';
import PaySetup from './pay/Setup';
import Assets from './hr/Assets';
import Reviews from './hr/Reviews';
import Training from './hr/Training';
import Timesheets from './hr/Timesheets';
import Shifts from './hr/Shifts';
import Overtime from './hr/Overtime';
import Letters from './hr/Letters';
import LetterView from './hr/LetterView';
import Policies from './hr/Policies';
import Warnings from './hr/Warnings';
import Helpdesk from './hr/Helpdesk';
import Probation from './hr/Probation';
import Renewals from './hr/Renewals';
import Declarations from './hr/Declarations';
import Skills from './hr/Skills';
import Feedback from './hr/Feedback';
import Manpower from './hr/Manpower';
import Statutory from './pay/Statutory';
import FinReports from './fin/Reports';
import FixedAssets from './fin/Assets';
import Exits from './hr/Exits';
import Targets from './crm/Targets';
import FinBank from './fin/Bank';
import FinBudgets from './fin/Budgets';
import FinBooks from './fin/Books';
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
import UserGuide from './guide/UserGuide';
import './admin.css';
import './crm/crm.css';
import './hr/hr.css';
import './fin/fin.css';

// The sidebar, module by module. A person sees a module only if it holds something their role may open.
const canRequestHiring = (u) => ['super_admin', 'admin', 'hr', 'department_manager'].includes(u.role);

const NAV = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    {
        label: 'My work', icon: UserCheck, items: [
            { to: '/admin/me', label: 'My HR', icon: UserRound, area: 'self' },
            { to: '/admin/interviews', label: 'My interviews', icon: MessageSquare },
            { to: '/admin/referrals', label: 'Refer someone', icon: Users },
            { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
            { to: '/admin/timesheets', label: 'Timesheets', icon: Clock, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/overtime', label: 'Overtime', icon: Timer, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/letters', label: 'Letters', icon: Mail, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/policies', label: 'Policies', icon: ScrollText, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/declarations', label: 'Tax declaration', icon: ReceiptText, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/skills', label: 'Skills', icon: Sparkles, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/feedback', label: '360° feedback', icon: MessagesSquare, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/helpdesk', label: 'HR helpdesk', icon: LifeBuoy, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/hr/warnings', label: 'Warnings', icon: TriangleAlert, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/reviews', label: 'Reviews', icon: Star, show: (u) => can(u, 'self') || can(u, 'hrm') },
            { to: '/admin/training', label: 'Training', icon: GraduationCap, show: (u) => can(u, 'self') || can(u, 'hrm') },
        ],
    },
    {
        label: 'CRM', icon: Target, items: [
            { to: '/admin/crm', label: 'CRM overview', icon: Target, area: 'crm', end: true },
            { to: '/admin/crm/leads', label: 'Leads', icon: Building2, area: 'crm' },
            { to: '/admin/crm/pipeline', label: 'Sales pipeline', icon: Kanban, area: 'crm' },
            { to: '/admin/crm/followups', label: 'Follow-ups', icon: AlarmClock, area: 'crm' },
            { to: '/admin/crm/deals', label: 'Deals', icon: Handshake, area: 'crm' },
            { to: '/admin/crm/contracts', label: 'Contracts', icon: FileSignature, area: 'crm' },
            { to: '/admin/crm/targets', label: 'Sales targets', icon: Goal, area: 'crm' },
            { to: '/admin/crm/settings', label: 'CRM settings', icon: Settings2, superOnly: true },
        ],
    },
    {
        label: 'HR & payroll', icon: IdCard, items: [
            { to: '/admin/hr/employees', label: 'Employees', icon: IdCard, area: 'hrm' },
            { to: '/admin/hr/org', label: 'Org chart', icon: Network, area: 'hrm' },
            { to: '/admin/hr/approvals', label: 'Approvals', icon: CheckSquare, area: 'hrm', level: 'approve' },
            { to: '/admin/hr/attendance', label: 'Attendance', icon: CalendarDays, area: 'hrm' },
            { to: '/admin/pay', label: 'Payroll', icon: Banknote, area: 'pay' },
            { to: '/admin/pay/statutory', label: 'Statutory statements', icon: FileSpreadsheet, area: 'pay' },
            { to: '/admin/hr/shifts', label: 'Shifts & roster', icon: CalendarClock, area: 'hrm' },
            { to: '/admin/hr/manpower', label: 'Manpower plan', icon: UsersRound, area: 'hrm' },
            { to: '/admin/hr/probation', label: 'Probation', icon: UserCheck2, area: 'hrm' },
            { to: '/admin/hr/renewals', label: 'Renewals', icon: IdCardLanyard, show: (u) => can(u, 'hrm') && can(u, 'hrm', 'sensitive') },
            { to: '/admin/hr/assets', label: 'Assets', icon: Laptop, area: 'hrm' },
            { to: '/admin/hr/exits', label: 'Exits', icon: DoorOpen, show: (u) => can(u, 'hrm') && can(u, 'hrm', 'sensitive') },
            { to: '/admin/hr/settings', label: 'HR settings', icon: SlidersHorizontal, area: 'hrm', level: 'write' },
        ],
    },
    {
        label: 'Finance', icon: PieChart, items: [
            { to: '/admin/fin', label: 'Finance overview', icon: PieChart, area: 'fin', end: true },
            { to: '/admin/fin/documents', label: 'Quotes & invoices', icon: FileText, area: 'fin' },
            { to: '/admin/fin/parties', label: 'Customers & vendors', icon: Contact, area: 'fin' },
            { to: '/admin/fin/bills', label: 'Vendor bills', icon: ReceiptText, area: 'fin' },
            { to: '/admin/fin/advances', label: 'Advances', icon: HandCoins, area: 'fin' },
            { to: '/admin/fin/claims', label: 'Expense claims', icon: Wallet, area: 'fin' },
            { to: '/admin/fin/bank', label: 'Bank', icon: Scale, area: 'fin' },
            { to: '/admin/fin/budgets', label: 'Budgets', icon: PiggyBank, area: 'fin' },
            { to: '/admin/fin/reports', label: 'Finance reports', icon: ChartNoAxesCombined, area: 'fin' },
            { to: '/admin/fin/assets', label: 'Fixed assets', icon: Package, area: 'fin' },
            { to: '/admin/fin/books', label: 'Books', icon: BookOpen, show: (u) => Boolean(u.fin?.includes('export')) },
            { to: '/admin/fin/settings', label: 'Finance settings', icon: Cog, area: 'fin', level: 'approve' },
        ],
    },
    {
        label: 'Recruitment', icon: Briefcase, items: [
            { to: '/admin/jobs', label: 'Job openings', icon: Briefcase, area: 'jobs', staffOnly: true },
            { to: '/admin/applications', label: 'Applications', icon: Inbox, area: 'applications', end: true },
            { to: '/admin/applications/board', label: 'Hiring board', icon: Kanban, area: 'applications' },
            { to: '/admin/applications/reports', label: 'Recruitment reports', icon: PieChart, area: 'applications' },
            { to: '/admin/requisitions', label: 'Hiring requests', icon: CheckSquare, show: canRequestHiring },
        ],
    },
    {
        label: 'Website', icon: Globe, items: [
            { to: '/admin/enquiries', label: 'Enquiries', icon: MessageSquare, area: 'enquiries' },
            { to: '/admin/site', label: 'Site content', icon: FilePenLine, area: 'resources' },
            { to: '/admin/resources', label: 'Resources', icon: FolderOpen, area: 'resources' },
            { to: '/admin/articles', label: 'Articles', icon: Newspaper, area: 'resources' },
            { to: '/admin/ads', label: 'Ads', icon: Megaphone, area: 'resources' },
        ],
    },
    {
        label: 'Administration', icon: ShieldCheck, items: [
            { to: '/admin/users', label: 'Users & access', icon: Users, superOnly: true },
            { to: '/admin/branches', label: 'Branches', icon: Landmark, superOnly: true },
            { to: '/admin/email', label: 'Email', icon: Send, superOnly: true },
            { to: '/admin/audit', label: 'Audit log', icon: History, area: 'audit' },
        ],
    },
    { to: '/admin/guide', label: 'User guide', icon: BookOpen },
    { to: '/admin/account', label: 'My profile', icon: UserRound },
];

const allowed = (user, locked) => (n) => (!locked || n.to === '/admin/account') && (!n.staffOnly || !isCrmOnly(user))
    && (!n.superOnly || isSuperAdmin(user)) && (!n.area || can(user, n.area, n.level)) && (!n.show || n.show(user));
const holds = (path) => (n) => (n.end ? path === n.to : path === n.to || path.startsWith(`${n.to}/`));

const SideNav = ({ user, locked, onPick }) => {
    const pathname = toInternal(useLocation().pathname, roleSlug(user.role));
    const groups = NAV.map((n) => (n.items ? { ...n, items: n.items.filter(allowed(user, locked)) } : n))
        .filter((n) => (n.items ? n.items.length : allowed(user, locked)(n)));
    const current = groups.find((g) => g.items?.some(holds(pathname)))?.label;
    // What the person opened or closed themselves; the module of the open page starts open.
    const [chosen, setChosen] = useState({});
    const link = ({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onPick}>
            <Icon size={18} aria-hidden="true" /> {label}
        </NavLink>
    );

    return (
        <nav>
            {groups.map((g) => {
                if (!g.items) return link(g);
                const open = chosen[g.label] ?? g.label === current;
                const id = `nav-${g.label.replace(/\W+/g, '-').toLowerCase()}`;
                return (
                    <div className="adm-group" key={g.label}>
                        <button type="button" className="adm-group-head" aria-expanded={open} aria-controls={id} onClick={() => setChosen((c) => ({ ...c, [g.label]: !open }))}>
                            <g.icon size={18} aria-hidden="true" /> {g.label}
                            <ChevronDown size={16} className="adm-chevron" aria-hidden="true" />
                        </button>
                        <div className="adm-group-items" id={id} hidden={!open}>{g.items.map(link)}</div>
                    </div>
                );
            })}
        </nav>
    );
};

const AdminShell = ({ session }) => {
    const logo = useLogo();
    const { user } = session;
    const [open, setOpen] = useState(false);
    const pathname = toInternal(useLocation().pathname, roleSlug(user.role));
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
                    <img src={logo} alt="" width="558" height="320" />
                    <span>KAM Global <small>Admin</small></span>
                    <button type="button" className="adm-nav-close" aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button>
                </div>
                <SideNav user={user} locked={locked} onPick={() => setOpen(false)} />
                <div className="adm-side-foot">
                    <Link to="/" target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden="true" /> View website</Link>
                    <button type="button" onClick={clearSession}><LogOut size={16} aria-hidden="true" /> Sign out</button>
                </div>
            </aside>
            <div className="adm-main">
                <div className="adm-topbar">
                    <button type="button" className="adm-nav-open" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
                    {!locked && <SearchBox />}
                    {!locked && <Notifications />}
                    <Link to="/admin/account" className="adm-user" title="My profile">
                        <Avatar user={user} />
                        <span>
                            <strong>{user.name}</strong>
                            <small>{roleLabel(user)}</small>
                        </span>
                    </Link>
                </div>
                <div className="adm-content">
                    {locked && pathname !== '/admin/account' ? <Navigate to="/admin/account" replace /> : (
                        <Routes>
                            <Route index element={<Navigate to="/admin" replace />} />
                            <Route path="dashboard" element={<Dashboard user={user} />} />
                            <Route path="jobs" element={<JobsAdmin user={user} />} />
                            <Route path="jobs/new" element={<JobEditor user={user} />} />
                            <Route path="jobs/:id" element={<JobEditor user={user} />} />
                            <Route path="applications" element={can(user, 'applications') ? <ApplicationsAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="applications/board" element={can(user, 'applications') ? <HiringBoard user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="applications/:id" element={can(user, 'applications') ? <ApplicationDetail user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="enquiries" element={can(user, 'enquiries') ? <EnquiriesAdmin user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm" element={can(user, 'crm') ? <CrmOverview /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/leads" element={can(user, 'crm') ? <CrmLeads key="leads" user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/leads/:id" element={can(user, 'crm') ? <CrmLeadDetail user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/followups" element={can(user, 'crm') ? <CrmLeads key="followups" user={user} followups /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/pipeline" element={can(user, 'crm') ? <CrmPipeline user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/deals" element={can(user, 'crm') ? <CrmDeals user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/contracts" element={can(user, 'crm') ? <CrmContracts user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="overview" element={<Navigate to="/admin" replace />} />
                            <Route path="announcements" element={<Announcements />} />
                            <Route path="interviews" element={<MyInterviews />} />
                            <Route path="referrals" element={<Referrals />} />
                            <Route path="requisitions" element={canRequestHiring(user) ? <Requisitions /> : <Navigate to="/admin" replace />} />
                            <Route path="applications/reports" element={can(user, 'applications') ? <Reports /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/advances" element={can(user, 'fin') ? <FinAdvances user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="pay/loans" element={can(user, 'pay') ? <PayLoans user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="email" element={user.role === 'super_admin' ? <EmailAdmin /> : <Navigate to="/admin" replace />} />
                            <Route path="timesheets" element={<Timesheets user={user} />} />
                            <Route path="overtime" element={<Overtime user={user} />} />
                            <Route path="hr/letters" element={<Letters user={user} />} />
                            <Route path="hr/letters/:id" element={<LetterView />} />
                            <Route path="hr/policies" element={<Policies />} />
                            <Route path="hr/warnings" element={<Warnings />} />
                            <Route path="hr/helpdesk" element={<Helpdesk />} />
                            <Route path="hr/declarations" element={<Declarations />} />
                            <Route path="hr/skills" element={<Skills />} />
                            <Route path="hr/feedback" element={<Feedback />} />
                            <Route path="hr/manpower" element={can(user, 'hrm') ? <Manpower /> : <Navigate to="/admin" replace />} />
                            <Route path="pay/statutory" element={can(user, 'pay') ? <Statutory /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/probation" element={can(user, 'hrm') ? <Probation user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/renewals" element={can(user, 'hrm') && can(user, 'hrm', 'sensitive') ? <Renewals user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/shifts" element={can(user, 'hrm') ? <Shifts user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="reviews" element={<Reviews user={user} />} />
                            <Route path="training" element={<Training user={user} />} />
                            <Route path="hr/assets" element={can(user, 'hrm') ? <Assets user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="hr/exits" element={can(user, 'hrm') ? <Exits user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="pay" element={can(user, 'pay') ? <Payroll user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="pay/setup" element={can(user, 'pay') ? <PaySetup user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="pay/runs/:id" element={can(user, 'pay') ? <PayRun user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/targets" element={can(user, 'crm') ? <Targets /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/bank" element={can(user, 'fin') ? <FinBank user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/budgets" element={can(user, 'fin') ? <FinBudgets user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/reports" element={can(user, 'fin') ? <FinReports user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/assets" element={can(user, 'fin') ? <FixedAssets user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="fin/books" element={can(user, 'fin') ? <FinBooks user={user} /> : <Navigate to="/admin" replace />} />
                            <Route path="crm/settings" element={isSuperAdmin(user) ? <CrmSettings /> : <Navigate to="/admin" replace />} />
                            <Route path="site" element={can(user, 'resources') ? <SiteContent user={user} /> : <Navigate to="/admin" replace />} />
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
                            <Route path="guide" element={<UserGuide user={user} nav={NAV} allowed={allowed} />} />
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

// Where the address bar should be: /login when signed out, /<role>/... when signed in. Old /admin/... addresses
// (bookmarks, emailed links, saved notifications) are carried over to the new ones.
const useRedirect = (session) => {
    const { pathname, search, hash } = useLocation();
    const slug = session?.token ? roleSlug(session.user?.role) : null;
    const offer = pathname.startsWith('/admin/offer/');
    if (offer) return null;
    if (!slug) {
        if (pathname === '/login') return null;
        const bare = pathname === '/admin' || pathname === '/admin/' || pathname.endsWith('/dashboard');
        return bare ? `/login${search}` : `/login?next=${encodeURIComponent(pathname + search + hash)}`;
    }
    if (pathname === '/login') {
        const next = new URLSearchParams(search).get('next') || '';
        return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : `/${slug}/dashboard`;
    }
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return slug === 'admin' ? null : toExternal(pathname, slug) + search + hash;
    const first = pathname.split('/')[1];
    return first === slug ? null : `/${slug}${pathname.slice(first.length + 1) || '/dashboard'}${search}${hash}`;
};

const AdminApp = () => {
    const session = useSession();
    const redirect = useRedirect(session);
    return (
        <>
            <Helmet>
                <title>Admin | KAM Global</title>
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>
            {redirect ? <Navigate to={redirect} replace /> : (
                <Routes>
                    {/* A candidate's private offer link works without a sign-in. */}
                    <Route path="offer/:token" element={<PublicOffer />} />
                    <Route path="*" element={session?.token ? <AdminShell session={session} /> : <AdminLogin />} />
                </Routes>
            )}
        </>
    );
};

export default AdminApp;
