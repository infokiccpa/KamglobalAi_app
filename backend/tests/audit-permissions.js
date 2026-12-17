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
const ROLES = ['super_admin', 'admin', 'hr', 'recruiter', 'department_manager', 'sales', 'marketing', 'viewer', 'employee', 'finance_manager', 'accountant', 'anon'];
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

const mounts = [['crm', '/api/admin/crm'], ['core', '/api/admin/core'], ['hr', '/api/admin/hr'], ['fin', '/api/admin/fin'], ['pay', '/api/admin/pay'], ['admin', '/api/admin']];
const routes = [];
for (const [file, prefix] of mounts) {
    const router = require(path.resolve(__dirname, `../src/routes/${file === 'admin' ? 'adminRoutes' : `${file}Routes`}`));
    for (const layer of router.stack) {
        if (!layer.route) continue;
        for (const method of Object.keys(layer.route.methods)) routes.push({ module: file, method: method.toUpperCase(), path: prefix + layer.route.path });
    }
}

(async () => {
    const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
    const workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'kam-audit-'));
    const server = spawn(process.execPath, [path.resolve(__dirname, '../src/index.js')], {
        cwd: workdir,
        env: { ...process.env, PORT: String(PORT), NODE_ENV: 'test', MONGODB_URI: mongo.getUri('kamaudit'), JWT_SECRET: 'audit-secret', ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password, DATA_KEY: 'test-only-data-key-of-32-characters!!', MAIL_CAPTURE: '1', EMAIL_USER: '', EMAIL_PASS: '', TRUST_PROXY: '1', ADMIN_NAME: 'Audit Admin' },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stderr.on('data', () => {});
    for (let i = 0; i < 150; i += 1) { try { if ((await fetch(`${BASE}/api/health`)).ok && (await call('POST', '/api/auth/login', { body: ADMIN })).status === 200) break; } catch { /* waiting */ } await new Promise((r) => setTimeout(r, 200)); }
    const root = (await call('POST', '/api/auth/login', { body: ADMIN })).data.token;
    const branch = (await call('POST', '/api/admin/core/branches', { token: root, body: { code: 'AU', name: 'Audit Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0] } })).data.data;
    const tokens = { super_admin: root, anon: undefined };
    for (const role of ROLES.filter((r) => r !== 'super_admin' && r !== 'anon')) {
        const user = { name: `U ${role}`, email: `${role}@audit.local`, password: 'CrmPassword123', role, branch: branch._id };
        const made = await call('POST', '/api/admin/users', { token: root, body: user });
        if (made.status !== 201) console.error('user', role, made.status, JSON.stringify(made.data));
        tokens[role] = (await call('POST', '/api/auth/login', { body: user })).data.token;
        // Everyone also has an employee record, so "own record" paths behave like they would for staff.
        await call('POST', '/api/admin/hr/employees', { token: root, body: { name: `U ${role}`, branch: branch._id, user: made.data.data?._id, joinedOn: '2026-01-01' } });
    }
    const out = [];
    for (const r of routes) {
        const url = r.path.replace(/:[A-Za-z]+/g, (m) => (/token|slug|key|kind|code|name/i.test(m) ? 'x' : '000000000000000000000000'));
        const row = { ...r, url, status: {} };
        for (const role of ROLES) {
            const res = await call(r.method, url, { token: tokens[role], body: r.method === 'GET' || r.method === 'DELETE' ? undefined : {} });
            row.status[role] = res.status;
        }
        out.push(row);
    }
    fs.writeFileSync(process.argv[2], JSON.stringify({ roles: ROLES, routes: out }, null, 1));
    console.log('routes', out.length);
    server.kill();
    await mongo.stop();
    fs.rmSync(workdir, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
