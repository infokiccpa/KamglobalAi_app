const SiteContent = require('../models/SiteContent');
const { audit } = require('../services/audit');

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const clean = (value, max) => String(value ?? '').trim().slice(0, max);
const list = (value, max) => (Array.isArray(value) ? value.slice(0, max) : []);
const STAT_KEYS = ['years', 'clients', 'industries', 'countries'];
const HR_TECH = ['ats', 'hrms', 'payroll'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Each part is checked here and saved whole, so a form can send only the part it edits.
const PARTS = {
    founder: (v) => ({ name: clean(v?.name, 80), messageLead: clean(v?.messageLead, 1200), featuredQuote: clean(v?.featuredQuote, 600) }),
    board: (v) => list(v, 12).map((p) => ({ name: clean(p?.name, 80), title: clean(p?.title, 80), focus: clean(p?.focus, 200), featured: p?.featured === true })).filter((p) => p.name),
    stats: (v) => list(v, 8).filter((s) => STAT_KEYS.includes(s?.key)).map((s) => {
        const value = s.value === '' || s.value === null || s.value === undefined ? null : Number(s.value);
        if (value !== null && (!Number.isFinite(value) || value < 0 || value > 1e7)) throw new Error('A figure must be a number');
        return { key: s.key, value, suffix: clean(s.suffix, 3), label: clean(s.label, 60) };
    }),
    company: (v) => ({ legalName: clean(v?.legalName, 160), cin: clean(v?.cin, 40), gstin: clean(v?.gstin, 40), registeredOffice: clean(v?.registeredOffice, 300) }),
    emails: (v) => list(v, 12).map((e) => ({ label: clean(e?.label, 60), email: clean(e?.email, 160).toLowerCase() })).filter((e) => e.label || e.email).map((e) => {
        if (!e.label || !EMAIL.test(e.email)) throw new Error('Each email needs a label and a valid address');
        return e;
    }),
    hrTech: (v) => Object.fromEntries(HR_TECH.map((slug) => [slug, {
        intro: clean(v?.[slug]?.intro, 1500),
        features: list(v?.[slug]?.features, 20).map((f) => ({ title: clean(f?.title, 80), desc: clean(f?.desc, 240) })).filter((f) => f.title),
    }])),
};

const read = async () => {
    const doc = await SiteContent.findById('site').lean();
    const { _id, createdAt, updatedAt, __v, logo, favicon, ...rest } = doc || {};
    return { ...rest, ...(logo?.version && { logoVersion: logo.version }), ...(favicon?.version && { faviconVersion: favicon.version }) };
};

// A small PNG, WebP or JPEG sent as a data URL (the admin page shrinks it first). The type is checked from the bytes too.
const MAX_LOGO = 150000;
const LOGO = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const MAGIC = { png: 'iVBORw0KGgo', webp: 'UklGR', jpeg: '/9j/' };

// @route   GET /api/site   (public: what the website shows)
const getPublic = async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60').json({ success: true, data: await read() });
};

// @route   GET /api/admin/site
const getAdmin = async (_req, res) => res.json({ success: true, data: await read() });

// @route   PUT /api/admin/site   { founder | board | stats | company | emails | hrTech }
const save = async (req, res) => {
    const parts = Object.keys(req.body || {}).filter((key) => PARTS[key]);
    if (!parts.length) return fail(res, 400, 'Nothing to save');
    let update;
    try {
        update = Object.fromEntries(parts.map((key) => [key, PARTS[key](req.body[key])]));
    } catch (err) {
        return fail(res, 400, err.message);
    }
    await SiteContent.updateOne({ _id: 'site' }, { $set: update }, { upsert: true });
    await audit(req, 'update', 'website content', { label: parts.join(', ') });
    return res.json({ success: true, data: await read() });
};

// The logo and the browser-tab icon work the same way: one picture each, stored with the site text but sent apart.
const picture = (field, what) => ({
    // @route   PUT /api/admin/site/${field}   { image }
    set: async (req, res) => {
        const image = req.body?.image;
        const match = typeof image === 'string' && image.length <= MAX_LOGO ? LOGO.exec(image) : null;
        if (!match || !match[2].startsWith(MAGIC[match[1]])) return fail(res, 400, `Choose a PNG, WebP or JPG ${what}, small enough to send`);
        await SiteContent.updateOne({ _id: 'site' }, { $set: { [field]: { data: image, version: Date.now() } } }, { upsert: true });
        await audit(req, 'update', 'website content', { label: field });
        return res.json({ success: true, data: await read() });
    },
    // @route   DELETE /api/admin/site/${field}   (back to the built-in one)
    remove: async (req, res) => {
        await SiteContent.updateOne({ _id: 'site' }, { $unset: { [field]: 1 } });
        await audit(req, 'delete', 'website content', { label: field });
        return res.json({ success: true, data: await read() });
    },
    // @route   GET /api/site/${field}   (public; the address changes with every new upload, so it can be kept)
    get: async (_req, res) => {
        const doc = await SiteContent.findById('site').select(`+${field}.data`).lean();
        const match = doc?.[field]?.data ? LOGO.exec(doc[field].data) : null;
        if (!match) return res.status(404).end();
        return res.set({ 'Content-Type': `image/${match[1]}`, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' }).send(Buffer.from(match[2], 'base64'));
    },
});
const logo = picture('logo', 'logo');
const favicon = picture('favicon', 'icon');

module.exports = { getPublic, getAdmin, save, logo, favicon };
