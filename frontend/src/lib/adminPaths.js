// Where the admin panel lives: the sign-in page is /login, and everything after it is /<role>/..., for example
// /sales/dashboard. Inside the panel the pages are still written as /admin/..., and are turned into the
// role's address when they are shown (see admin/router.jsx), so one page list serves every role.

// First words the public website already uses; a role called the same gets "-team" added.
const PUBLIC_FIRST = ['hr', 'about', 'apply-now', 'careers', 'contact', 'cookies', 'engagement-models', 'faq', 'industries', 'jobs', 'kamglobal-ai', 'learnx', 'newsletter', 'outsourcing', 'privacy', 'privacy-policy', 'products', 'resources', 'services', 'subscribe', 'support', 'team', 'terms', 'unsubscribe', 'login', 'api', 'uploads', 'assets'];

export const BUILT_IN_ROLES = ['super_admin', 'admin', 'hr', 'recruiter', 'department_manager', 'sales', 'marketing', 'viewer', 'employee', 'finance_manager', 'accountant'];

export const roleSlug = (role) => {
    const slug = String(role || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'staff';
    return PUBLIC_FIRST.includes(slug) ? `${slug}-team` : slug;
};

const KNOWN = new Set(BUILT_IN_ROLES.map(roleSlug));

// A candidate's private offer link keeps its own address and needs no sign-in.
const isOffer = (path) => path.startsWith('/admin/offer/');

// "/admin/fin/books" becomes "/finance-manager/fin/books"; "/admin" becomes the role's dashboard.
export const toExternal = (to, slug) => {
    if (typeof to !== 'string') return to && typeof to === 'object' && typeof to.pathname === 'string' ? { ...to, pathname: toExternal(to.pathname, slug) } : to;
    const match = /^\/admin(?=$|[/?#])/.exec(to);
    if (!match || isOffer(to)) return to;
    if (!slug) return '/login';
    const rest = to.slice(6).replace(/^\/(?=$|[?#])/, '');
    return rest === '' || rest[0] === '?' || rest[0] === '#' ? `/${slug}/dashboard${rest}` : `/${slug}${rest}`;
};

// The other way round, so the menu can tell which page is open.
export const toInternal = (path, slug) => {
    if (!slug) return path;
    if (path === `/${slug}` || path === `/${slug}/dashboard`) return '/admin';
    return path.startsWith(`/${slug}/`) ? `/admin${path.slice(slug.length + 1)}` : path;
};

// Whether an address belongs to the admin panel, for the page shell and the analytics scripts.
export const isAdminPath = (pathname, slug) => {
    if (pathname === '/login' || pathname === '/admin' || pathname.startsWith('/admin/')) return true;
    const [, first, second] = pathname.split('/');
    return Boolean(first) && (first === slug || (KNOWN.has(first) && Boolean(second)) || second === 'dashboard');
};
