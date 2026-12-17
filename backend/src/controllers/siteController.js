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
    const { _id, createdAt, updatedAt, __v, ...rest } = doc || {};
    return rest;
};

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

module.exports = { getPublic, getAdmin, save };
