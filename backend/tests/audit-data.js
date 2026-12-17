// One-off audit: call every admin route as every built-in role and write what happened to a JSON file.
// Usage: node tests/audit-permissions.js <output.json>
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { MongoMemoryServer } = require('mongodb-memory-server');

const PORT = 5098;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { email: 'admin@test.local', password: 'SuperSecret123' };
const ROLES = ['super_admin', 'admin', 'hr', 'recruiter', 'department_manager', 'sales', 'marketing', 'viewer', 'employee', 'finance_manager', 'accountant'];
let n = 0;
const call = async (method, url, { token, body } = {}) => {
    const headers = { 'X-Forwarded-For': `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n++ & 255}` };
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(BASE + url, { method, headers, body: payload });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, data: type.includes('json') ? await res.json().catch(() => ({})) : await res.text().catch(() => '') };
};


(async () => {
    const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
    const workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'kam-audit-'));
    const server = spawn(process.execPath, [path.resolve(__dirname, '../src/index.js')], {
        cwd: workdir,
        env: { ...process.env, PORT: String(PORT), NODE_ENV: 'test', MONGODB_URI: mongo.getUri('kamaudit'), JWT_SECRET: 'audit-secret', ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password, DATA_KEY: 'test-only-data-key-of-32-characters!!', MAIL_CAPTURE: '1', EMAIL_USER: '', EMAIL_PASS: '', TRUST_PROXY: '1', ADMIN_NAME: 'Audit Admin' },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stderr.on('data', () => {});
    for (let i = 0; i < 150; i += 1) { try { if ((await fetch(BASE + '/api/health')).ok && (await call('POST', '/api/auth/login', { body: ADMIN })).status === 200) break; } catch { /* waiting */ } await new Promise((r) => setTimeout(r, 200)); }
    const root = (await call('POST', '/api/auth/login', { body: ADMIN })).data.token;
    const mk = async (code, name) => (await call('POST', '/api/admin/core/branches', { token: root, body: { code, name, country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0] } })).data.data;
    const branch = await mk('AU', 'Audit Town');
    const other = await mk('BU', 'Other Town');
    const tokens = { super_admin: root };
    const emps = {};
    for (const role of ROLES.filter((r) => r !== 'super_admin')) {
        const user = { name: 'U ' + role, email: role + '@audit.local', password: 'CrmPassword123', role, branch: branch._id };
        const made = await call('POST', '/api/admin/users', { token: root, body: user });
        tokens[role] = (await call('POST', '/api/auth/login', { body: user })).data.token;
        emps[role] = (await call('POST', '/api/admin/hr/employees', { token: root, body: { name: 'U ' + role, branch: branch._id, user: made.data.data._id, joinedOn: '2026-01-01' } })).data.data;
    }
    // A second branch with its own person, to see whether branch limits hold.
    const far = (await call('POST', '/api/admin/hr/employees', { token: root, body: { name: 'Far Away', branch: other._id, joinedOn: '2026-01-01' } })).data.data;
    const em = tokens.employee;
    const out = {};
    const seed = async (label, p) => { const r = await p; out['seed ' + label] = r.status; return r; };
    await seed('claim', call('POST', '/api/admin/fin/claims', { token: em, body: { date: '2026-12-10', category: 'Travel', description: 'Taxi', amount: 500 } }));
    await seed('timesheet', call('POST', '/api/admin/hr/timesheets', { token: em, body: { date: '2026-12-10', project: 'P', hours: 2 } }));
    await seed('overtime', call('POST', '/api/admin/hr/overtime', { token: em, body: { date: '2026-12-10', hours: 2, payout: 'pay', reason: 'x' } }));
    await seed('letter', call('POST', '/api/admin/hr/letters', { token: em, body: { type: 'address_proof', purpose: 'bank' } }));
    await seed('ticket', call('POST', '/api/admin/hr/tickets', { token: em, body: { category: 'other', subject: 'Salary issue', message: 'private matter', confidential: true } }));
    await seed('leave', call('POST', '/api/admin/hr/leave', { token: em, body: { from: '2026-12-21', to: '2026-12-21', reason: 'x' } }));
    await seed('warning', call('POST', '/api/admin/hr/warnings', { token: root, body: { employee: emps.employee._id, subject: 'Late again', details: 'x' } }));
    await seed('review', call('POST', '/api/admin/hr/reviews', { token: root, body: { employee: emps.employee._id, cycle: '2026 H2', goals: [{ text: 'Ship', weight: 100 }] } }));
    await seed('structure', call('PUT', '/api/admin/pay/structures/' + emps.employee._id, { token: root, body: { components: [{ name: 'Basic', type: 'earning', amount: 40000 }] } }));
    await seed('private', call('PUT', '/api/admin/hr/employees/' + emps.employee._id + '/private', { token: root, body: { bankName: 'Secret Bank', bankAccount: '123456789', pan: 'ABCDE1234F' } }));
    const run = await seed('run', call('POST', '/api/admin/pay/runs', { token: root, body: { branch: branch._id, month: '2026-11' } }));
    const runId = run.data?.data?._id;
    if (runId) { await call('POST', '/api/admin/pay/runs/' + runId + '/approve', { token: root }); }
    const lead = (await call('POST', '/api/admin/crm/leads', { token: root, body: { companyName: 'Secret Lead Co' } })).data.data;
    const rows = [];
    const probe = async (label, url, pick) => {
        const row = { label };
        for (const role of ROLES) {
            const r = await call('GET', url, { token: tokens[role] });
            row[role] = r.status >= 400 ? r.status : pick(r.data);
        }
        rows.push(row);
    };
    const len = (path) => (d) => { let v = d; for (const k of path.split('.')) v = v?.[k]; if (Array.isArray(v)) return v.length; if (v && typeof v === 'object') return Object.entries(v).filter(([, x]) => Array.isArray(x)).map(([k, x]) => k + ':' + x.length).join(','); return v === undefined ? 'n/a' : v; };
    await probe('hr/letters rows', '/api/admin/hr/letters', len('data.rows'));
    await probe('hr/warnings', '/api/admin/hr/warnings', len('data'));
    await probe('hr/overtime', '/api/admin/hr/overtime', len('data'));
    await probe('hr/timesheets', '/api/admin/hr/timesheets', len('data'));
    await probe('hr/reviews', '/api/admin/hr/reviews', len('data'));
    await probe('hr/tickets', '/api/admin/hr/tickets', len('data'));
    await probe('hr/declarations', '/api/admin/hr/declarations', len('data'));
    await probe('hr/approvals', '/api/admin/hr/approvals', (d) => JSON.stringify(Object.fromEntries(Object.entries(d.data || {}).map(([k, v]) => [k, Array.isArray(v) ? v.length : v]))));
    await probe('hr/employees', '/api/admin/hr/employees', len('data'));
    await probe('hr/register', '/api/admin/hr/register', (d) => (Array.isArray(d.data) ? d.data.length : Array.isArray(d.data?.rows) ? d.data.rows.length : 'n/a'));
    await probe('hr/org', '/api/admin/hr/org', len('data'));
    await probe('hr/attendance (others?)', '/api/admin/hr/attendance', (d) => (Array.isArray(d.data) ? d.data.length : 'n/a'));
    await probe('fin/claims', '/api/admin/fin/claims', len('data'));
    await probe('hr/employees/:EM', '/api/admin/hr/employees/' + emps.employee._id, (d) => (d.data ? 'sees' : 'none'));
    await probe('hr/employees/:EM/private', '/api/admin/hr/employees/' + emps.employee._id + '/private', (d) => JSON.stringify(d.data || d).includes('Secret Bank') ? 'SEES-BANK' : 'no-bank');
    await probe('hr/employees/:FAR', '/api/admin/hr/employees/' + far._id, (d) => (d.data ? 'sees' : 'none'));
    await probe('hr/employees list incl FAR', '/api/admin/hr/employees', (d) => JSON.stringify(d).includes('Far Away') ? 'sees-far' : 'no-far');
    await probe('pay/runs', '/api/admin/pay/runs', len('data'));
    if (runId) await probe('pay/runs/:id', '/api/admin/pay/runs/' + runId, (d) => (d.data ? 'sees' : 'none'));
    await probe('pay/mine (others pay?)', '/api/admin/pay/mine', (d) => (Array.isArray(d.data) ? d.data.length : 'n/a'));
    await probe('pay/loans', '/api/admin/pay/loans', len('data'));
    await probe('crm/leads', '/api/admin/crm/leads', len('data'));
    await probe('crm lead detail', '/api/admin/crm/leads/' + lead._id, (d) => (d.data ? 'sees' : 'none'));
    await probe('search Secret', '/api/admin/core/search?q=Secret', (d) => (d.data || []).map((x) => x.kind).join('|') || 'none');
    await probe('search Salary/Bank etc', '/api/admin/core/search?q=U%20', (d) => (d.data || []).length);
    await probe('core/referrals', '/api/admin/core/referrals', len('data'));
    await probe('core/interviews', '/api/admin/core/interviews', len('data'));
    await probe('core/dashboard keys', '/api/admin/core/dashboard', (d) => Object.keys(d.data || d).join(','));
    await probe('hr/me', '/api/admin/hr/me', (d) => (d.data ? 'own' : 'none'));
    fs.writeFileSync(process.argv[2], JSON.stringify({ seeds: out, rows }, null, 1));
    server.kill();
    await mongo.stop();
    fs.rmSync(workdir, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
