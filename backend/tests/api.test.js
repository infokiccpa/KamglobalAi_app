const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const http = require('node:http');
const PDFDocument = require('pdfkit');

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { email: 'admin@test.local', password: 'SuperSecret123' };

let mongo;
let server;
let workdir;
let aiMock;
const aiCalls = [];
const AI_PORT = 5098;
const ctx = {};

// Stands in for the OpenAI service: the résumé text decides the answer.
const startAiMock = () => new Promise((resolve) => {
    aiMock = http.createServer((req, res) => {
        let raw = '';
        req.on('data', (c) => { raw += c; });
        req.on('end', () => {
            const body = JSON.parse(raw || '{}');
            aiCalls.push({ auth: req.headers.authorization, body });
            const content = body.messages?.[1]?.content || '';
            const reply = (status, payload) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(payload)); };
            if (content.includes('RATELIMITED')) return reply(429, {});
            const msg = (text) => reply(200, { model: 'mock-model', choices: [{ message: { content: text } }] });
            if (content.includes('GARBAGE')) return msg('not json at all');
            const score = Number((content.match(/SCORE=(\d+)/) || [])[1] ?? 60);
            return msg(JSON.stringify({ score, matched: ['Payroll'], missing: ['Kuwait labour law'], summary: 'Fits the role.', experienceYears: 3, questions: ['Tell us about a payroll error you fixed.'] }));
        });
    }).listen(AI_PORT);
    aiMock.on('listening', resolve);
});

const pdfBuffer = (text) => new Promise((resolve) => {
    const doc = new PDFDocument();
    const parts = [];
    doc.on('data', (d) => parts.push(d));
    doc.on('end', () => resolve(Buffer.concat(parts)));
    doc.fontSize(11).text(text);
    doc.end();
});

const api = async (method, url, { token, body, form, ip } = {}) => {
    const headers = {};
    if (ip) headers['X-Forwarded-For'] = ip;
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
    }
    const res = await fetch(BASE + url, { method, headers, body: payload });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
};

const waitForServer = async () => {
    for (let i = 0; i < 100; i += 1) {
        try {
            const res = await fetch(`${BASE}/api/health`);
            if (res.ok) {
                const login = await api('POST', '/api/auth/login', { body: ADMIN });
                if (login.status === 200) return;
            }
        } catch {
            // server not up yet
        }
        await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error('Server did not start');
};

const resumeForm = (fields) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append('resume', new Blob(['%PDF-1.4 test resume'], { type: 'application/pdf' }), 'cv.pdf');
    form.append('degreeCertificate', new Blob(['%PDF-1.4 degree'], { type: 'application/pdf' }), 'degree.pdf');
    return form;
};

const applicant = {
    firstName: 'Asha',
    middleName: 'K',
    lastName: 'Rao',
    email: 'asha@example.com',
    phone: '9876543210',
    countryCode: '+91',
    dateOfBirth: '1998-04-12',
    gender: 'Female',
    country: 'India',
    state: 'Tamil Nadu',
    city: 'Chennai',
    qualification: "Bachelor's Degree",
    fieldOfStudy: 'Computer Science / Information Technology',
    candidateType: 'Fresher',
    experience: 'Fresher (0 years)',
    position: 'General application',
    consent: 'true',
};

before(async () => {
    await startAiMock();
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
    workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'kam-api-'));
    server = spawn(process.execPath, [path.resolve(__dirname, '../src/index.js')], {
        cwd: workdir,
        env: {
            ...process.env,
            PORT: String(PORT),
            NODE_ENV: 'test',
            MONGODB_URI: mongo.getUri('kamtest'),
            JWT_SECRET: 'test-secret-for-api-tests-only',
            ADMIN_EMAIL: ADMIN.email,
            ADMIN_PASSWORD: ADMIN.password,
            DATA_KEY: 'test-only-data-key-of-32-characters!!',
            MAIL_CAPTURE: '1',
            OPENAI_API_KEY: 'sk-test-not-real',
            OPENAI_BASE_URL: `http://127.0.0.1:${AI_PORT}/v1`,
            CV_ANALYZER_CONSENT_OK: 'true',
            CV_BULK_MAX: '3',
            EMAIL_USER: '',
            EMAIL_PASS: '',
            TRUST_PROXY: '1',
            ADMIN_NAME: 'Test Admin',
            EMAIL_USER: '',
            EMAIL_PASS: '',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stderr.on('data', (d) => process.stderr.write(d));
    await waitForServer();
});

after(async () => {
    server?.kill();
    aiMock?.close();
    await mongo?.stop();
    if (workdir) fs.rmSync(workdir, { recursive: true, force: true });
});

test('admin routes require a token', async () => {
    const res = await api('GET', '/api/admin/applications');
    assert.equal(res.status, 401);
    const bad = await api('GET', '/api/admin/applications', { token: 'nope' });
    assert.equal(bad.status, 401);
});

test('login rejects wrong password and accepts the seeded super admin', async () => {
    const wrong = await api('POST', '/api/auth/login', { body: { email: ADMIN.email, password: 'wrong-password-1' } });
    assert.equal(wrong.status, 401);
    const ok = await api('POST', '/api/auth/login', { body: ADMIN });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.token);
    assert.equal(ok.data.user.role, 'super_admin');
    assert.equal(ok.data.user.passwordHash, undefined);
    ctx.admin = ok.data.token;
    const me = await api('GET', '/api/auth/me', { token: ctx.admin });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, ADMIN.email);
});

test('profile shows only the signed-in person', async () => {
    assert.equal((await api('GET', '/api/auth/profile')).status, 401);
    const mine = await api('GET', '/api/auth/profile', { token: ctx.admin });
    assert.equal(mine.status, 200);
    assert.equal(mine.data.data.employee, null);
    assert.ok(mine.data.data.account.lastLoginAt);
});

test('super admin creates recruiter and viewer users', async () => {
    const weak = await api('POST', '/api/admin/users', {
        token: ctx.admin,
        body: { name: 'Weak', email: 'weak@test.local', password: 'short', role: 'viewer' },
    });
    assert.equal(weak.status, 400);

    for (const role of ['recruiter', 'viewer']) {
        const created = await api('POST', '/api/admin/users', {
            token: ctx.admin,
            body: { name: `Test ${role}`, email: `${role}@test.local`, password: 'Password12345', role },
        });
        assert.equal(created.status, 201, JSON.stringify(created.data));
        const login = await api('POST', '/api/auth/login', { body: { email: `${role}@test.local`, password: 'Password12345' } });
        assert.equal(login.status, 200);
        ctx[role] = login.data.token;
    }
    const list = await api('GET', '/api/admin/users', { token: ctx.admin });
    assert.equal(list.data.data.length, 3);
    const forbidden = await api('GET', '/api/admin/users', { token: ctx.recruiter });
    assert.equal(forbidden.status, 403);
});

test('recruiter posts jobs; only published ones are public', async () => {
    const published = await api('POST', '/api/admin/jobs', {
        token: ctx.recruiter,
        body: {
            board: 'hr',
            title: 'Payroll Executive',
            category: 'Finance',
            location: 'Dubai',
            experience: '2-4 years',
            employmentType: 'Full-time',
            summary: 'Run monthly payroll.',
            requirements: 'Payroll experience\nExcel',
            status: 'published',
        },
    });
    assert.equal(published.status, 201, JSON.stringify(published.data));
    assert.deepEqual(published.data.data.requirements, ['Payroll experience', 'Excel']);
    assert.ok(published.data.data.publishedAt);
    ctx.jobId = published.data.data._id;

    const draft = await api('POST', '/api/admin/jobs', {
        token: ctx.recruiter,
        body: { board: 'careers', title: 'React Developer', location: 'Remote', status: 'draft' },
    });
    assert.equal(draft.status, 201, JSON.stringify(draft.data));
    ctx.draftId = draft.data.data._id;

    const viewerPost = await api('POST', '/api/admin/jobs', { token: ctx.viewer, body: { title: 'X', location: 'Y' } });
    assert.equal(viewerPost.status, 403);

    const hr = await api('GET', '/api/jobs?board=hr');
    assert.equal(hr.data.data.length, 1);
    assert.equal(hr.data.data[0].createdBy, undefined);
    const later = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const scheduled = await api('POST', '/api/admin/jobs', {
        token: ctx.recruiter,
        body: { board: 'careers', title: 'Scheduled Analyst', location: 'Hyderabad', status: 'published', publishAt: later },
    });
    assert.equal(scheduled.status, 201, JSON.stringify(scheduled.data));
    const hidden = await api('GET', `/api/jobs/${scheduled.data.data._id}`);
    assert.equal(hidden.status, 404);

    const withDocs = await api('POST', '/api/admin/jobs', {
        token: ctx.recruiter,
        body: {
            board: 'hr',
            title: 'Document Controlled Role',
            location: 'Chennai',
            status: 'published',
            requiredDocuments: ['salary', 'salary', 'passport'],
        },
    });
    assert.equal(withDocs.status, 201, JSON.stringify(withDocs.data));
    assert.deepEqual(withDocs.data.data.requiredDocuments, ['salary']);
    ctx.docJobId = withDocs.data.data._id;

    const careers = await api('GET', '/api/jobs?board=careers');
    assert.equal(careers.data.data.length, 0);
    const draftPublic = await api('GET', `/api/jobs/${ctx.draftId}`);
    assert.equal(draftPublic.status, 404);
    const one = await api('GET', `/api/jobs/${ctx.jobId}`);
    assert.equal(one.status, 200);
});

test('candidate applies to a job with a resume', async () => {
    const noResume = await api('POST', '/api/applications', { form: (() => { const f = new FormData(); f.append('firstName', 'A'); return f; })() });
    assert.equal(noResume.status, 400);

    const toDraft = await api('POST', '/api/applications', { form: resumeForm({ ...applicant, jobId: ctx.draftId }) });
    assert.equal(toDraft.status, 400);

    const missingSlip = await api('POST', '/api/applications', { form: resumeForm({ ...applicant, email: 'docs@example.com', jobId: ctx.docJobId }) });
    assert.equal(missingSlip.status, 400);

    const ok = await api('POST', '/api/applications', { form: resumeForm({ ...applicant, jobId: ctx.jobId }) });
    assert.equal(ok.status, 201, JSON.stringify(ok.data));
    assert.match(ok.data.reference, /^KGA-\d{8}-[A-F0-9]{6}$/);

    const general = await api('POST', '/api/applications', {
        form: resumeForm({ ...applicant, email: 'second@example.com', firstName: '<script>x</script>' }),
    });
    assert.equal(general.status, 201, JSON.stringify(general.data));

    const bot = await api('POST', '/api/applications', { form: resumeForm({ ...applicant, website: 'spam.example' }) });
    assert.equal(bot.status, 201);

    const exe = new FormData();
    Object.entries(applicant).forEach(([k, v]) => exe.append(k, v));
    exe.append('resume', new Blob(['MZ'], { type: 'application/octet-stream' }), 'cv.exe');
    const badFile = await api('POST', '/api/applications', { form: exe });
    assert.equal(badFile.status, 400);
});

test('resumes are not publicly served', async () => {
    const res = await api('GET', '/uploads/resumes/');
    assert.notEqual(res.status, 200);
});

test('admin reviews applications: list, filter, status, notes, resume, CSV', async () => {
    const list = await api('GET', '/api/admin/applications', { token: ctx.viewer });
    assert.equal(list.status, 200);
    assert.equal(list.data.total, 2);
    assert.equal(list.data.data[0].resumePath, undefined);

    const forJob = await api('GET', `/api/admin/applications?job=${ctx.jobId}`, { token: ctx.viewer });
    assert.equal(forJob.data.total, 1);
    const app = forJob.data.data[0];
    assert.equal(app.position, 'Payroll Executive (Dubai)');
    assert.equal(app.board, 'hr');

    const viewerEdit = await api('PATCH', `/api/admin/applications/${app._id}`, { token: ctx.viewer, body: { status: 'reviewed' } });
    assert.equal(viewerEdit.status, 403);

    const updated = await api('PATCH', `/api/admin/applications/${app._id}`, {
        token: ctx.recruiter,
        body: { status: 'shortlisted', note: 'Strong payroll background' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.data.status, 'shortlisted');
    assert.equal(updated.data.data.notes.length, 2);

    const resume = await fetch(`${BASE}/api/admin/applications/${app._id}/resume`, {
        headers: { Authorization: `Bearer ${ctx.viewer}` },
    });
    assert.equal(resume.status, 200);
    assert.match(await resume.text(), /%PDF/);

    const csv = await api('GET', '/api/admin/applications/export', { token: ctx.recruiter });
    assert.equal(csv.status, 200);
    assert.match(csv.data, /Payroll Executive \(Dubai\)/);

    const jobs = await api('GET', '/api/admin/jobs', { token: ctx.viewer });
    const job = jobs.data.data.find((j) => j._id === ctx.jobId);
    assert.equal(job.applications, 1);

    const del = await api('DELETE', `/api/admin/jobs/${ctx.jobId}`, { token: ctx.recruiter });
    assert.equal(del.status, 400);

    const stats = await api('GET', '/api/admin/stats', { token: ctx.viewer });
    assert.equal(stats.status, 200);
});

test('closing a job removes it from the public site', async () => {
    const closed = await api('PUT', `/api/admin/jobs/${ctx.jobId}`, { token: ctx.recruiter, body: { status: 'closed' } });
    assert.equal(closed.status, 200);
    const hr = await api('GET', '/api/jobs?board=hr');
    assert.equal(hr.data.data.some((job) => job._id === ctx.jobId), false);
    assert.equal(hr.data.data.some((job) => job._id === ctx.docJobId), true);
});

test('super admin can deactivate a user, which blocks their token', async () => {
    const users = await api('GET', '/api/admin/users', { token: ctx.admin });
    const viewer = users.data.data.find((u) => u.role === 'viewer');
    const off = await api('PATCH', `/api/admin/users/${viewer._id}`, { token: ctx.admin, body: { active: false } });
    assert.equal(off.status, 200);
    const blocked = await api('GET', '/api/admin/stats', { token: ctx.viewer });
    assert.equal(blocked.status, 401);

    const admin = users.data.data.find((u) => u.role === 'super_admin');
    const selfDemote = await api('PATCH', `/api/admin/users/${admin._id}`, { token: ctx.admin, body: { role: 'viewer' } });
    assert.equal(selfDemote.status, 400);
});

test('enquiries are listed for admins', async () => {
    const res = await api('GET', '/api/admin/enquiries', { token: ctx.admin });
    assert.equal(res.status, 200);
});

test('health endpoint reports connected database', async () => {
    const res = await api('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.database, 'connected');
});

test('waitlist accepts modern email formats and rejects invalid ones', async () => {
    const valid = await api('POST', '/api/waitlist', {
        body: { name: 'Parent One', email: 'parent+2026@kamglobal.school', gradeRange: 'Grade 5' },
    });
    assert.equal(valid.status, 201);

    const invalid = await api('POST', '/api/waitlist', {
        body: { name: 'Bad Email', email: 'not-an-email' },
    });
    assert.equal(invalid.status, 400);
});

test('invalid admin object ids return 404 and post title edits update slug', async () => {
    const badJob = await api('GET', '/api/admin/jobs/not-an-id', { token: ctx.admin });
    assert.equal(badJob.status, 404);
    const badUser = await api('PATCH', '/api/admin/users/not-an-id', { token: ctx.admin, body: { name: 'X' } });
    assert.equal(badUser.status, 404);
    const badRes = await api('DELETE', '/api/admin/resources/not-an-id', { token: ctx.admin });
    assert.equal(badRes.status, 404);
    const badPost = await api('PUT', '/api/admin/posts/not-an-id', {
        token: ctx.admin,
        body: { title: 'T', summary: 'S', body: 'B' },
    });
    assert.equal(badPost.status, 404);

    const created = await api('POST', '/api/admin/posts', {
        token: ctx.admin,
        body: { title: 'Initial Title', summary: 'Summary', body: 'Body content', published: true },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.data.slug, 'initial-title');

    const updated = await api('PUT', `/api/admin/posts/${created.data.data.id}`, {
        token: ctx.admin,
        body: { title: 'Updated Title', summary: 'Summary', body: 'Body content', published: true },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.data.slug, 'updated-title');
});

test('CRM: access, duplicates, stage sync, import and deals', async () => {
    const admin = (await api('POST', '/api/auth/login', { body: ADMIN })).data.token;
    const signIn = async (role) => {
        const user = { name: `CRM ${role}`, email: `crm-${role}@test.local`, password: 'CrmPassword123', role };
        assert.equal((await api('POST', '/api/admin/users', { token: admin, body: user })).status, 201);
        return (await api('POST', '/api/auth/login', { body: user })).data.token;
    };
    const sales = await signIn('sales');
    const hr = await signIn('hr');
    const crm = (method, url, body, token = sales) => api(method, `/api/admin/crm${url}`, { token, body });

    assert.equal((await api('GET', '/api/admin/crm/leads')).status, 401);
    assert.equal((await crm('GET', '/leads', undefined, hr)).status, 403);

    const made = await crm('POST', '/leads', { companyName: 'Acme Ltd', phone: '+91 98765-00000', contractValue: '120,000', durationMonths: 24 });
    assert.equal(made.status, 201);
    assert.equal(made.data.data.leadId, 'KG-LD-00001');
    assert.equal(made.data.data.acv, 60000);
    const id = made.data.data._id;
    assert.equal((await crm('POST', '/leads', { companyName: 'ACME LTD.' })).status, 409);
    assert.equal((await crm('POST', '/leads', { companyName: 'Other', phone: '919876500000' })).status, 409);
    assert.equal((await crm('GET', '/leads?q=(')).status, 200);

    const won = await crm('PATCH', `/leads/${id}`, { currentStatus: 'Project Won' });
    assert.equal(won.data.data.stage, 'Won');
    assert.equal(won.data.data.leadStatus, 'Won');
    const reopened = await crm('PATCH', `/leads/${id}`, { stage: 'Proposal' });
    assert.equal(reopened.data.data.leadStatus, 'Warm');

    assert.equal((await crm('POST', `/leads/${id}/activities`, { type: 'call', text: 'Spoke' })).status, 400);
    assert.equal((await crm('POST', `/leads/${id}/activities`, { type: 'note', text: 'Spoke' })).status, 201);

    const rows = Array.from({ length: 1500 }, (_, i) => ({ companyName: `Import ${i}`, notes: 'x'.repeat(200) }));
    rows.push({ companyName: 'acme ltd' }, { companyName: '' }, { companyName: 'Closed Co', leadStatus: 'won' });
    const imported = await crm('POST', '/leads/import', { rows });
    assert.equal(imported.status, 200);
    assert.equal(imported.data.data.imported, 1501);
    assert.equal(imported.data.data.duplicates, 1);
    assert.equal(imported.data.data.errors.length, 2);
    assert.equal((await crm('GET', '/leads?stage=Won')).data.total, 1);

    assert.equal((await crm('POST', `/leads/${id}/deals`, {})).status, 201);
    assert.equal((await crm('POST', `/leads/${id}/deals`, {})).status, 409);
    const summary = (await crm('GET', '/summary')).data.data;
    assert.deepEqual(summary.wonAcv, { USD: 60000 });
    assert.equal(summary.total, 1502);

    assert.equal((await crm('DELETE', `/leads/${id}`)).status, 403);
    assert.equal((await crm('DELETE', `/leads/${id}`, undefined, admin)).status, 200);
    assert.equal((await crm('GET', `/leads/${id}`)).status, 404);
    assert.equal((await crm('GET', '/deals')).data.data.length, 0);
    assert.deepEqual((await crm('GET', '/summary')).data.data.wonAcv, {});

    await crm('POST', '/leads/import', { rows: [{ companyName: 'Alias Co', source: 'website', currentStatus: 'Call next week' }] });
    const alias = (await crm('GET', '/leads?q=Alias')).data.data[0];
    assert.equal(alias.source, 'Website Form');
    assert.match(alias.notes, /Call next week/);
});

test('CRM: read-only roles and leads from website enquiries', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body })).data.token;
    const admin = await signIn(ADMIN);
    const user = { name: 'CRM Viewer', email: 'crm-viewer@test.local', password: 'CrmPassword123', role: 'viewer' };
    assert.equal((await api('POST', '/api/admin/users', { token: admin, body: user })).status, 201);
    const viewer = await signIn(user);
    const crm = (method, url, body, token = admin) => api(method, `/api/admin/crm${url}`, { token, body });

    assert.equal((await crm('GET', '/leads', undefined, viewer)).status, 200);
    assert.equal((await crm('GET', '/summary', undefined, viewer)).status, 200);
    assert.equal((await crm('POST', '/leads', { companyName: 'Nope' }, viewer)).status, 403);
    assert.equal((await crm('GET', '/leads/export', undefined, viewer)).status, 403);
    const owners = (await crm('GET', '/meta')).data.data.owners.map((o) => o.name);
    assert.ok(!owners.includes('CRM Viewer'));

    const send = (subject) => api('POST', '/api/contact', {
        body: { name: 'Priya Nair', email: 'priya@buyer.example', phone: '+91 91234 56789', subject, message: 'Need a team of five', company: 'Buyer Pvt Ltd', consent: true },
    });
    assert.ok((await send('First enquiry')).status < 300);
    assert.ok((await send('Second enquiry')).status < 300);
    const enquiries = (await api('GET', '/api/admin/enquiries?q=priya', { token: admin })).data.data;
    assert.equal(enquiries.length, 2);

    assert.equal((await crm('POST', `/enquiries/${enquiries[0]._id}/lead`, undefined, viewer)).status, 403);
    const made = await crm('POST', `/enquiries/${enquiries[0]._id}/lead`);
    assert.equal(made.status, 201);
    assert.equal(made.data.data.source, 'Website Form');
    assert.equal(made.data.data.companyName, 'Buyer Pvt Ltd');
    for (const enquiry of enquiries) {
        const again = await crm('POST', `/enquiries/${enquiry._id}/lead`);
        assert.equal(again.data.created, false);
        assert.equal(again.data.data._id, made.data.data._id);
    }
    assert.equal((await crm('GET', '/leads?q=Buyer')).data.total, 1);
});

test('CRM: custom roles and editable lists', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body })).data;
    const admin = (await signIn(ADMIN)).token;
    const crm = (method, url, body, token = admin) => api(method, `/api/admin/crm${url}`, { token, body });

    const created = await crm('POST', '/roles', { name: 'Field Agent', permissions: ['edit'] });
    assert.equal(created.status, 201);
    const role = created.data.data.find((r) => r.name === 'Field Agent');
    assert.deepEqual(role.permissions, ['view', 'edit']);

    const user = { name: 'Agent', email: 'agent@test.local', password: 'CrmPassword123', role: role.key };
    assert.equal((await api('POST', '/api/admin/users', { token: admin, body: user })).status, 201);
    const session = await signIn(user);
    assert.deepEqual(session.user.crm, ['view', 'edit']);
    assert.equal(session.user.roleName, 'Field Agent');
    const agent = session.token;

    // CRM only: no other admin area, no settings.
    for (const url of ['/api/admin/stats', '/api/admin/jobs', '/api/admin/applications', '/api/admin/enquiries', '/api/admin/users']) {
        assert.equal((await api('GET', url, { token: agent })).status, 403, url);
    }
    assert.equal((await crm('GET', '/roles', undefined, agent)).status, 403);
    assert.equal((await crm('POST', '/enquiries/000000000000000000000000/lead', undefined, agent)).status, 403);
    assert.equal((await crm('POST', '/leads', { companyName: 'Agent Co' }, agent)).status, 201);
    assert.equal((await crm('GET', '/leads/export', undefined, agent)).status, 403);

    // Removing every permission removes access at once, with no fallback to some default.
    await crm('PATCH', `/roles/${role.key}`, { permissions: [] });
    assert.equal((await crm('GET', '/leads', undefined, agent)).status, 403);
    assert.equal((await crm('DELETE', `/roles/${role.key}`)).status, 400);
    assert.equal((await crm('PATCH', '/roles/super_admin', { permissions: [] })).status, 400);

    await crm('POST', '/leads', { companyName: 'Euro Co', currency: 'EUR' });
    const saved = await crm('PUT', '/settings', { currencies: ['inr'] });
    assert.equal(saved.status, 400, 'currencies in use cannot be dropped');
    const ok = await crm('PUT', '/settings', { stages: ['Demo', 'Qualified'], sources: [...(await crm('GET', '/settings')).data.data.lists.sources, 'Events'] });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.data.data.lists.stages, ['New Lead', 'Demo', 'Qualified', 'Won', 'Lost']);
    const lead = await crm('POST', '/leads', { companyName: 'Event Co', source: 'Events', stage: 'Demo' });
    assert.equal(lead.data.data.stage, 'Demo');
    assert.equal(lead.data.data.source, 'Events');
    assert.equal((await crm('PUT', '/settings', { stages: ['Qualified'] })).status, 400, 'stage in use');
});

test('Core: sales see their own leads, managers their team', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body })).data.token;
    const admin = await signIn(ADMIN);
    const branches = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data;
    assert.deepEqual(branches.map((b) => b.currency).sort(), ['INR', 'KWD']);

    const make = async (name, role, extra = {}) => {
        const user = { name, email: `${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, ...extra };
        const res = await api('POST', '/api/admin/users', { token: admin, body: user });
        assert.equal(res.status, 201);
        return { id: res.data.data._id, token: await signIn(user) };
    };
    const boss = await make('Boss', 'department_manager', { branch: branches[0]._id });
    const ravi = await make('Ravi', 'sales', { reportsTo: boss.id });
    const sara = await make('Sara', 'sales');
    const crm = (who, method, url, body) => api(method, `/api/admin/crm${url}`, { token: who, body });

    const lead = (await crm(ravi.token, 'POST', '/leads', { companyName: 'Ravi Client', phone: '+965 5555 1234', currency: 'KWD', contractValue: '100.125', durationMonths: 12 })).data.data;
    assert.equal(lead.acv, 100.125, 'dinar keeps three decimals');

    assert.equal((await crm(ravi.token, 'GET', '/leads')).data.total, 1);
    assert.equal((await crm(sara.token, 'GET', '/leads')).data.total, 0);
    assert.equal((await crm(boss.token, 'GET', '/leads')).data.total, 1);
    assert.equal((await crm(sara.token, 'GET', `/leads/${lead._id}`)).status, 404);
    assert.equal((await crm(sara.token, 'PATCH', `/leads/${lead._id}`, { notes: 'mine now' })).status, 404);
    assert.equal((await crm(sara.token, 'POST', `/leads/${lead._id}/deals`, {})).status, 404);
    assert.equal((await crm(sara.token, 'GET', `/leads?owner=${ravi.id}`)).data.total, 0);
    assert.equal((await crm(sara.token, 'GET', '/summary')).data.data.total, 0);
    const dup = await crm(sara.token, 'POST', '/leads', { companyName: 'Ravi Client' });
    assert.equal(dup.status, 409);
    assert.ok(!dup.data.error.includes(lead.leadId), 'no details of a colleague lead');
    assert.equal((await crm(ravi.token, 'PATCH', `/leads/${lead._id}`, { owner: sara.id })).status, 400);
    assert.equal((await crm(ravi.token, 'PATCH', `/leads/${lead._id}`, { owner: '' })).status, 400);

    const deal = (await crm(ravi.token, 'POST', `/leads/${lead._id}/deals`, {})).data.data;
    assert.equal((await crm(sara.token, 'GET', '/deals')).data.data.length, 0);
    assert.equal((await crm(sara.token, 'PATCH', `/deals/${deal._id}`, { status: 'cancelled' })).status, 404);
    assert.equal((await crm(boss.token, 'GET', '/deals')).data.data.length, 1);

    const circle = await api('PATCH', `/api/admin/users/${boss.id}`, { token: admin, body: { reportsTo: ravi.id } });
    assert.equal(circle.status, 400);

    assert.equal((await api('GET', '/api/admin/core/audit', { token: ravi.token })).status, 403);
    assert.equal((await api('GET', '/api/admin/core/branches', { token: ravi.token })).status, 403);
    const trail = (await api('GET', '/api/admin/core/audit?entity=lead', { token: admin })).data.data;
    assert.ok(trail.some((e) => e.byName === 'Ravi' && e.action === 'create' && e.label.includes('Ravi Client')));
    const users = (await api('GET', '/api/admin/core/audit?entity=user', { token: admin })).data.data;
    assert.ok(users.length && !JSON.stringify(users).includes('CrmPassword123'));
});

test('HRM: records, private details, leave, attendance and approvals', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body })).data.token;
    const admin = await signIn(ADMIN);
    const make = async (name, role, extra = {}) => {
        const user = { name, email: `hrm.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, ...extra };
        const res = await api('POST', '/api/admin/users', { token: admin, body: user });
        assert.equal(res.status, 201);
        return { id: res.data.data._id, token: await signIn(user) };
    };
    const officer = await make('Hema', 'hr');
    const lead = await make('Lina', 'department_manager');
    const worker = await make('Omar', 'employee', { reportsTo: lead.id });
    const other = await make('Peer', 'employee');
    const hr = (who, method, url, body) => api(method, `/api/admin/hr${url}`, { token: who.token, body });

    const branch = (await hr(officer, 'GET', '/meta')).data.data.branches.find((b) => b.code === 'KW');
    const added = await hr(officer, 'POST', '/employees', { name: 'Omar K', branch: branch._id, user: worker.id, joinedOn: '2020-01-01' });
    assert.equal(added.status, 201);
    const emp = added.data.data;
    assert.match(emp.code, /^KG-EMP-/);
    const second = (await hr(officer, 'POST', '/employees', { name: 'Peer P', branch: branch._id, user: other.id })).data.data;
    assert.equal((await hr(officer, 'POST', '/employees', { name: 'Twice', branch: branch._id, user: worker.id })).status, 400);

    // Private numbers: stored encrypted, shown masked, readable by the person and HR only.
    assert.equal((await hr(officer, 'PUT', `/employees/${emp._id}/private`, { civilId: '289010112345' })).status, 200);
    const seen = (await hr(worker, 'GET', `/employees/${emp._id}`)).data.data;
    assert.equal(seen.private.civilId, '••••2345');
    assert.equal((await hr(worker, 'GET', `/employees/${emp._id}/private`)).data.data.civilId, '289010112345');
    assert.equal((await hr(lead, 'GET', `/employees/${emp._id}`)).data.data.private, undefined);
    assert.equal((await hr(lead, 'GET', `/employees/${emp._id}/private`)).status, 403);
    assert.equal((await hr(other, 'GET', `/employees/${emp._id}`)).status, 404);
    assert.equal((await hr(worker, 'GET', '/employees')).status, 403);
    assert.equal((await hr(lead, 'GET', '/employees')).data.data.length, 1, 'manager sees the team');

    const form = new FormData();
    form.append('title', 'Civil ID');
    form.append('type', 'civil_id');
    form.append('expiresOn', '2020-05-01');
    form.append('file', new Blob(['%PDF-1.4 id'], { type: 'application/pdf' }), 'id.pdf');
    assert.equal((await api('POST', `/api/admin/hr/employees/${emp._id}/documents`, { token: officer.token, form })).status, 201);
    const doc = (await hr(worker, 'GET', `/employees/${emp._id}`)).data.documents[0];
    assert.equal(doc.storedName, undefined);
    assert.equal((await hr(worker, 'GET', `/documents/${doc._id}`)).status, 200);
    assert.equal((await hr(other, 'GET', `/documents/${doc._id}`)).status, 404);
    assert.equal((await hr(lead, 'GET', `/documents/${doc._id}`)).status, 404);
    assert.equal((await hr(officer, 'GET', '/expiring')).data.data[0].expired, true);

    // Leave: Friday and Saturday are Kuwait's weekend, holidays are not counted either.
    const year = new Date().getUTCFullYear() + 1;
    let sunday = new Date(Date.UTC(year, 2, 1));
    while (sunday.getUTCDay() !== 0) sunday = new Date(sunday.getTime() + 86400000);
    const day = (n) => new Date(sunday.getTime() + n * 86400000).toISOString().slice(0, 10);
    assert.equal((await hr(officer, 'POST', '/holidays', { branch: branch._id, date: day(1), name: 'Test holiday' })).status, 201);
    const type = (await hr(officer, 'POST', '/leave-types', { name: 'Annual', daysPerYear: 10 })).data.data;
    const applied = await hr(worker, 'POST', '/leave', { type: type._id, from: day(0), to: day(7) });
    assert.equal(applied.status, 201);
    assert.equal(applied.data.data.days, 5);
    assert.equal((await hr(worker, 'POST', '/leave', { type: type._id, from: day(0), to: day(0) })).status, 409);
    assert.equal((await hr(worker, 'POST', '/leave', { type: type._id, from: day(14), to: day(25) })).status, 400, 'over balance');
    assert.equal((await hr(worker, 'POST', '/leave', { employee: second._id, type: type._id, from: day(14), to: day(14) })).status, 404);

    const request = applied.data.data;
    assert.equal((await hr(worker, 'PATCH', `/leave/${request._id}`, { status: 'approved' })).status, 403);
    assert.equal((await hr(lead, 'GET', '/approvals')).data.data.leave.length, 1);
    assert.equal((await hr(lead, 'PATCH', `/leave/${request._id}`, { status: 'approved' })).status, 200);
    assert.equal((await hr(lead, 'PATCH', `/leave/${request._id}`, { status: 'rejected' })).status, 400);
    const summary = (await hr(worker, 'GET', `/leave/summary?year=${year}`)).data.data;
    assert.equal(summary.balances[0].used, 5);
    assert.equal(summary.balances[0].left, 5);

    // Attendance and corrections.
    assert.equal((await hr(worker, 'POST', '/attendance/punch')).status, 200);
    assert.equal((await hr(worker, 'POST', '/attendance/punch')).status, 200);
    assert.equal((await hr(worker, 'POST', '/attendance/punch')).status, 409);
    assert.equal((await hr(worker, 'POST', '/attendance/correction', { date: '2020-03-02', in: '09:00', out: '18:00', reason: 'Forgot' })).status, 201);
    const wait = (await hr(lead, 'GET', '/approvals')).data.data.attendance[0];
    assert.equal((await hr(worker, 'PATCH', `/attendance/${wait._id}`, { approve: true })).status, 403);
    assert.equal((await hr(lead, 'PATCH', `/attendance/${wait._id}`, { approve: true })).status, 200);
    const march = (await hr(officer, 'GET', '/register?month=2020-03')).data.data.rows.find((r) => r._id === emp._id);
    assert.equal(march.marks[1], 'P');
    assert.equal(march.marks[2], 'A');
    assert.equal(march.present, 1);

    // HR cannot approve or edit their own time.
    const self = (await hr({ token: admin }, 'POST', '/employees', { name: 'Hema H', branch: branch._id, user: officer.id })).data.data;
    const own = (await hr(officer, 'POST', '/leave', { type: type._id, from: day(14), to: day(14) })).data.data;
    assert.equal((await hr(officer, 'PATCH', `/leave/${own._id}`, { status: 'approved' })).status, 403);
    assert.equal((await hr(officer, 'PUT', '/attendance', { employee: self._id, date: '2020-03-02', in: '09:00' })).status, 403);
    assert.equal((await hr(officer, 'PATCH', `/employees/${self._id}`, { user: '' })).status, 400);

    const trail = JSON.stringify((await api('GET', '/api/admin/core/audit', { token: admin })).data.data);
    assert.ok(trail.includes('private details') && !trail.includes('289010112345'));
});

test('CRM: many leads can be assigned at once', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body })).data.token;
    const admin = await signIn(ADMIN);
    const rep = { name: 'Bulk Rep', email: 'bulk@test.local', password: 'CrmPassword123', role: 'sales' };
    const id = (await api('POST', '/api/admin/users', { token: admin, body: rep })).data.data._id;
    const token = await signIn(rep);
    const ids = [];
    for (const companyName of ['Bulk One', 'Bulk Two']) {
        ids.push((await api('POST', '/api/admin/crm/leads', { token: admin, body: { companyName } })).data.data._id);
    }
    const sneak = await api('POST', '/api/admin/crm/leads/assign', { token, body: { ids, owner: id } });
    assert.equal(sneak.data.data.assigned, 0, 'cannot take leads you cannot see');
    const moved = await api('POST', '/api/admin/crm/leads/assign', { token: admin, body: { ids, owner: id } });
    assert.equal(moved.data.data.assigned, 2);
    assert.equal((await api('GET', '/api/admin/crm/leads', { token })).data.total, 2);
});

test('Finance: invoices, GST, credit notes, payments, bills and expenses', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body })).data.token;
    const admin = await signIn(ADMIN);
    const branches = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data;
    const india = branches.find((b) => b.code === 'IN');
    const kuwait = branches.find((b) => b.code === 'KW');
    const make = async (name, role, extra = {}) => {
        const user = { name, email: `fin.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, ...extra };
        const res = await api('POST', '/api/admin/users', { token: admin, body: user });
        assert.equal(res.status, 201);
        return { id: res.data.data._id, token: await signIn(user) };
    };
    const clerk = await make('Asif', 'accountant');
    const boss = await make('Farah', 'finance_manager');
    const manager = await make('Manu', 'department_manager');
    const staff = await make('Sam', 'employee', { reportsTo: manager.id });
    const f = (who, method, url, body) => api(method, `/api/admin/fin${url}`, { token: who.token, body });

    assert.equal((await f(staff, 'GET', '/overview')).status, 403);
    assert.equal((await f(clerk, 'PUT', `/company/${india._id}`, { legalName: 'X' })).status, 403);
    assert.equal((await f(boss, 'PUT', `/company/${india._id}`, { legalName: 'KAM India Pvt Ltd', taxId: '29ABCDE1234F1Z5', state: 'Karnataka', prefix: 'IN' })).status, 200);
    assert.equal((await f(boss, 'PUT', `/company/${kuwait._id}`, { legalName: 'KAM Kuwait', prefix: 'IN' })).status, 409);
    assert.equal((await f(boss, 'PUT', `/company/${kuwait._id}`, { legalName: 'KAM Kuwait', prefix: 'KW' })).status, 200);

    const local = (await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'Mysuru Traders', state: 'Karnataka', country: 'IN' })).data.data;
    const abroad = (await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'Gulf Co', country: 'KW' })).data.data;
    assert.equal((await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'gulf co' })).status, 409);

    const lines = [{ description: 'Development', qty: 3, rate: '333.33', taxRate: 18 }];
    const draft = (await f(clerk, 'POST', '/documents', { kind: 'invoice', branch: india._id, customer: local._id, date: '2026-05-10', lines })).data.data;
    assert.equal(draft.taxType, 'intra');
    assert.deepEqual([draft.subtotal, draft.cgst, draft.sgst, draft.igst, draft.total], [999.99, 90, 90, 0, 1179.99]);
    assert.equal(draft.number, undefined);
    assert.equal((await f(clerk, 'POST', `/documents/${draft._id}/issue`)).status, 403);
    const issued = (await f(boss, 'POST', `/documents/${draft._id}/issue`)).data.data;
    assert.equal(issued.number, 'IN/26-27/0001');
    assert.equal((await f(clerk, 'PATCH', `/documents/${draft._id}`, { notes: 'x' })).status, 400);
    assert.equal((await f(clerk, 'DELETE', `/documents/${draft._id}`)).status, 400);

    // Numbers follow the dates and have no gaps; an export carries no tax.
    const old = (await f(clerk, 'POST', '/documents', { branch: india._id, customer: abroad._id, date: '2026-05-01', currency: 'USD', lines })).data.data;
    assert.equal(old.taxType, 'export');
    assert.equal(old.total, 999.99);
    assert.equal((await f(boss, 'POST', `/documents/${old._id}/issue`)).status, 400);
    await f(clerk, 'PATCH', `/documents/${old._id}`, { date: '2026-05-12' });
    assert.equal((await f(boss, 'POST', `/documents/${old._id}/issue`)).data.data.number, 'IN/26-27/0002');
    // A quotation and the Kuwait branch have series of their own.
    const quote = (await f(clerk, 'POST', '/documents', { kind: 'quote', branch: kuwait._id, customer: abroad._id, date: '2026-06-01', lines: [{ description: 'Audit', qty: 1, rate: '100.125' }] })).data.data;
    assert.equal(quote.total, 100.125);
    assert.equal(quote.currency, 'KWD');
    assert.equal((await f(boss, 'POST', `/documents/${quote._id}/issue`)).data.data.number, 'KW-QT/2026/0001');
    const converted = await f(clerk, 'POST', `/documents/${quote._id}/convert`);
    assert.equal(converted.status, 201);
    assert.equal((await f(clerk, 'POST', `/documents/${quote._id}/convert`)).status, 409);

    // Payments and credit notes can never exceed what is owed.
    const pay = (body) => f(clerk, 'POST', `/documents/${draft._id}/payments`, { date: '2026-05-20', ...body });
    assert.equal((await pay({ amount: '2000' })).status, 400);
    assert.equal((await pay({ amount: '900', tds: '100' })).status, 201);
    const note = (await f(clerk, 'POST', `/documents/${draft._id}/credit-note`)).data.data;
    assert.equal((await f(boss, 'POST', `/documents/${note._id}/issue`)).status, 400);
    await f(clerk, 'PATCH', `/documents/${note._id}`, { lines: [{ description: 'Discount', qty: 1, rate: '100', taxRate: 18 }] });
    assert.equal((await f(boss, 'POST', `/documents/${note._id}/issue`)).data.data.number, 'IN-CN/26-27/0001');
    let now = (await f(clerk, 'GET', `/documents/${draft._id}`)).data.data;
    assert.equal(now.outstanding, 61.99);
    assert.equal((await f(boss, 'POST', `/documents/${draft._id}/cancel`)).status, 400);
    assert.equal((await f(clerk, 'POST', `/payments/${now.payments[0]._id}/void`)).status, 403);
    assert.equal((await f(boss, 'POST', `/payments/${now.payments[0]._id}/void`)).status, 200);
    now = (await f(clerk, 'GET', `/documents/${draft._id}`)).data.data;
    assert.equal(now.outstanding, 1061.99);

    const vendor = (await f(clerk, 'POST', '/parties', { kind: 'vendor', name: 'Cloud Host' })).data.data;
    const bill = { branch: india._id, vendor: vendor._id, billNo: 'CH-9', date: '2026-05-05', amount: '1000', tax: '180' };
    const added = (await f(clerk, 'POST', '/bills', bill)).data.data;
    assert.equal(added.total, 1180);
    assert.equal((await f(clerk, 'POST', '/bills', bill)).status, 400);
    assert.equal((await f(clerk, 'POST', `/bills/${added._id}/payments`, { date: '2026-05-06', amount: '1180' })).status, 201);
    assert.equal((await f(boss, 'POST', `/bills/${added._id}/cancel`)).status, 400);

    // Expense claim: self service, approved by the manager, paid by finance.
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Sam S', branch: india._id, user: staff.id } });
    const claim = (await f(staff, 'POST', '/claims', { date: '2026-05-02', category: 'Travel', description: 'Cab', amount: '450' })).data.data;
    assert.equal(claim.currency, 'INR');
    assert.equal((await f(staff, 'PATCH', `/claims/${claim._id}`, { status: 'approved' })).status, 403);
    assert.equal((await f(manager, 'GET', '/claims')).data.data.length, 1);
    assert.equal((await f(manager, 'PATCH', `/claims/${claim._id}`, { status: 'approved' })).status, 200);
    assert.equal((await f(manager, 'POST', `/claims/${claim._id}/pay`, { date: '2026-05-22' })).status, 403);
    assert.equal((await f(clerk, 'POST', `/claims/${claim._id}/pay`, { date: '2026-05-22' })).status, 200);

    // A closed period takes nothing new.
    await f(boss, 'PUT', `/company/${india._id}`, { lockedThrough: '2026-05-31' });
    assert.equal((await pay({ amount: '10' })).status, 400);
    assert.equal((await f(clerk, 'POST', '/bills', { ...bill, billNo: 'CH-10' })).status, 400);

    const sales = (await f(clerk, 'GET', '/reports/sales?from=2026-04-01&to=2027-03-31')).data;
    assert.ok(sales.includes('IN/26-27/0001') && sales.includes('"Credit note"') && sales.includes(',-100,-9,-9,0,0,-118,'));
    const overview = (await f(boss, 'GET', '/overview')).data.data.currencies.find((c) => c.currency === 'INR');
    assert.equal(overview.receivable, 1061.99);

    // A branch-limited role sees only its own branch.
    await api('PATCH', '/api/admin/crm/roles/accountant', { token: admin, body: { fin: { scope: 'branch' } } });
    assert.equal((await f(clerk, 'GET', '/documents')).data.data.length, 0);
    await api('PATCH', `/api/admin/users/${clerk.id}`, { token: admin, body: { branch: kuwait._id } });
    const mine = (await f(clerk, 'GET', '/documents')).data.data;
    assert.ok(mine.length && mine.every((d) => d.branch === kuwait._id));
    assert.equal((await f(clerk, 'GET', `/documents/${draft._id}`)).status, 404);
});

test('Two-step sign-in: setup, login, replay, recovery codes, lock and reset', async () => {
    const totp = require('../src/services/totp');
    const now = () => Math.floor(Date.now() / 1000 / totp.STEP_SECONDS);
    // RFC 6238 test vector (SHA-1, secret "12345678901234567890").
    assert.equal(totp.codeAt('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082');

    const admin = (await api('POST', '/api/auth/login', { body: ADMIN })).data.token;
    const creds = { email: 'twostep@test.local', password: 'CrmPassword123' };
    const id = (await api('POST', '/api/admin/users', { token: admin, body: { ...creds, name: 'Two Step', role: 'sales' } })).data.data._id;
    const login = (extra = {}) => api('POST', '/api/auth/login', { body: { ...creds, ...extra }, ip: '203.0.113.7' });
    const token = (await login()).data.token;

    assert.equal((await api('POST', '/api/auth/2fa/setup', { token, body: { password: 'wrong' } })).status, 400);
    const { secret } = (await api('POST', '/api/auth/2fa/setup', { token, body: { password: creds.password } })).data;
    assert.equal((await api('POST', '/api/auth/2fa/enable', { token, body: { code: '000000' } })).status, 400);
    const other = (await login()).data.token;
    await new Promise((resolve) => setTimeout(resolve, 2100));
    const first = totp.codeAt(secret, now());
    const { recovery, token: renewed } = (await api('POST', '/api/auth/2fa/enable', { token, body: { code: first } })).data;
    assert.equal((await api('GET', '/api/auth/me', { token: other })).status, 401, 'other devices are signed out');
    assert.equal((await api('GET', '/api/auth/me', { token: renewed })).status, 200);
    assert.equal(recovery.length, 8);

    const half = await login();
    assert.equal(half.data.twoFactor, true);
    assert.equal(half.data.token, undefined);
    assert.equal((await login({ code: first })).status, 401, 'a used code is refused');
    const ok = await login({ code: totp.codeAt(secret, now() + 1) });
    assert.ok(ok.data.token);
    assert.equal(ok.data.user.twoFactorEnabled, true);
    assert.equal(ok.data.user.twoFactor, undefined);
    assert.ok((await login({ code: recovery[0] })).data.token);
    assert.equal((await login({ code: recovery[0] })).status, 401, 'a recovery code works once');

    const list = (await api('GET', '/api/admin/users', { token: admin })).data.data;
    assert.ok(!JSON.stringify(list).includes('recovery'));
    for (let i = 0; i < 4; i += 1) await login({ code: '111111' });
    assert.match((await login({ code: recovery[1] })).data.error, /15 minutes/);

    await api('PATCH', `/api/admin/users/${id}`, { token: admin, body: { resetTwoFactor: true } });
    assert.ok((await login()).data.token, 'password alone works after a reset');
});

test('HR: onboarding checklist and org chart', async () => {
    const admin = (await api('POST', '/api/auth/login', { body: ADMIN })).data.token;
    const hr = (method, url, body, token = admin) => api(method, `/api/admin/hr${url}`, { token, body });
    assert.equal((await hr('PUT', '/onboarding', { items: ['Sign policy', ' ', 'Sign policy', 'Get laptop'] })).data.data.length, 2);
    const branch = (await hr('GET', '/meta')).data.data.branches[0];
    const made = (await hr('POST', '/employees', { name: 'New Joiner', branch: branch._id })).data.data;
    assert.equal(made.checklist, undefined);
    const view = (await hr('GET', `/employees/${made._id}`)).data;
    assert.deepEqual(view.checklist.map((s) => s.text), ['Sign policy', 'Get laptop']);
    const ticked = (await hr('POST', `/employees/${made._id}/checklist`, { item: view.checklist[0]._id, done: true })).data.data;
    assert.ok(ticked[0].done && ticked[0].doneBy);
    assert.ok((await hr('GET', '/org')).data.data.some((n) => n.name === 'New Joiner'));
});

test('Finance: amount in words, emailing, repeating invoices and offer letter', async () => {
    const { inWords } = require('../src/services/words');
    assert.equal(inWords(123456789, 'INR'), 'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Eighty Nine Paise Only');
    assert.equal(inWords(100125, 'KWD'), 'Kuwaiti Dinars One Hundred and One Hundred Twenty Five Fils Only');
    assert.equal(inWords(100000000, 'USD'), 'US Dollars One Million Only');
    const { advance } = require('../src/services/recurring');
    assert.equal(advance('2027-01-31', 'month', 31), '2027-02-28');
    assert.equal(advance('2027-02-28', 'month', 31), '2027-03-31');
    assert.equal(advance('2026-11-15', 'quarter', 15), '2027-02-15');

    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.9' })).data.token;
    const admin = await signIn(ADMIN);
    const f = (method, url, body) => api(method, `/api/admin/fin${url}`, { token: admin, body });
    const branch = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data.find((b) => b.code === 'IN');
    const customer = (await f('POST', '/parties', { kind: 'customer', name: 'Retainer Client', country: 'IN', state: 'Karnataka' })).data.data;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: branch.timezone }).format(new Date());
    const draft = (await f('POST', '/documents', { branch: branch._id, customer: customer._id, date: today, lines: [{ description: 'Retainer', qty: 1, rate: '1000' }] })).data.data;
    assert.equal((await f('POST', `/documents/${draft._id}/email`)).status, 400, 'a draft is not sent');
    assert.equal((await f('POST', `/documents/${draft._id}/repeat`, { every: 'month', nextDate: today })).status, 400);
    await f('POST', `/documents/${draft._id}/issue`);
    assert.match((await f('GET', `/documents/${draft._id}`)).data.data.inWords, /^Rupees One Thousand/);
    assert.match((await f('POST', `/documents/${draft._id}/email`)).data.error, /email address/);
    await f('PATCH', `/parties/${customer._id}`, { email: 'client@example.com' });
    assert.equal((await f('POST', `/documents/${draft._id}/email`, { reminder: true })).status, 200);

    assert.equal((await f('POST', `/documents/${draft._id}/repeat`, { every: 'month', nextDate: '2020-01-01' })).status, 400);
    assert.equal((await f('POST', `/documents/${draft._id}/repeat`, { every: 'month', nextDate: today })).status, 201);
    assert.equal((await f('POST', `/documents/${draft._id}/repeat`, { every: 'month', nextDate: today })).status, 409);
    const drafts = (await f('GET', '/documents?kind=invoice&status=draft')).data.data.filter((d) => d.customer.name === 'Retainer Client');
    assert.equal(drafts.length, 1, 'due today, so one draft is made at once');
    assert.equal(drafts[0].total, draft.total);
    const [plan] = (await f('GET', '/recurring')).data.data;
    assert.ok(plan.active && plan.nextDate > today);
    await f('POST', `/documents/${drafts[0]._id}/issue`);
    assert.equal((await f('GET', `/documents/${drafts[0]._id}`)).data.data.repeats, true);
    assert.equal((await f('POST', `/documents/${drafts[0]._id}/repeat`, { every: 'month', nextDate: today })).status, 409, 'a copy cannot start a second plan');
    assert.equal((await f('POST', `/recurring/${plan._id}/stop`)).status, 200);

    const hr = (method, url, body) => api(method, `/api/admin/hr${url}`, { token: admin, body });
    const employee = (await hr('POST', '/employees', { name: 'Offer Person', branch: branch._id, designation: 'Developer', joinedOn: today })).data.data;
    const offer = (await hr('GET', `/employees/${employee._id}/offer`)).data.data;
    assert.match(offer.template, /\{salary\}/);
    assert.equal(offer.values.joining_date, today);
    assert.equal((await hr('PUT', '/offer-template', { text: 'Hello {name}' })).data.data, 'Hello {name}');
    assert.match((await hr('PUT', '/offer-template', { text: '' })).data.data, /Offer of employment/);
});

test('Notices, extra contacts, contracts and daily reminders', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.11' })).data.token;
    const admin = await signIn(ADMIN);
    const make = async (name, role) => {
        const user = { name, email: `rem.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const seller = await make('Rita', 'sales');
    const other = await make('Omar', 'sales');
    const crm = (who, method, url, body) => api(method, `/api/admin/crm${url}`, { token: who.token, body });
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    const lead = (await crm(seller, 'POST', '/leads', { companyName: 'Reminder Works', nextFollowupAt: yesterday })).data.data;
    const saved = await crm(seller, 'PATCH', `/leads/${lead._id}`, { contacts: [{ name: 'Second Person', email: 'two@example.com' }] });
    assert.equal(saved.data.data.contacts[0].name, 'Second Person');
    assert.equal((await crm(seller, 'PATCH', `/leads/${lead._id}`, { contacts: [{ name: '' }] })).status, 400);

    const soon = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    const made = await crm(seller, 'POST', `/leads/${lead._id}/contracts`, { title: 'Support', startDate: '2026-01-01', endDate: soon, value: 1000 });
    assert.equal(made.status, 201);
    assert.equal((await crm(seller, 'POST', `/leads/${lead._id}/contracts`, { title: 'Bad', startDate: '2026-05-01', endDate: '2026-01-01' })).status, 400);
    assert.equal((await crm(other, 'GET', '/contracts')).data.data.length, 0);
    assert.equal((await crm(other, 'PATCH', `/contracts/${made.data.data._id}`, { status: 'ended' })).status, 404);
    assert.equal((await crm(seller, 'GET', '/contracts')).data.data[0].company, 'Reminder Works');

    const core = (who, method, url) => api(method, `/api/admin/core${url}`, { token: who.token });
    assert.equal((await core(seller, 'POST', '/reminders')).status, 403);
    assert.equal((await core({ token: admin }, 'POST', '/reminders')).status, 200);
    await core({ token: admin }, 'POST', '/reminders');
    const notices = (await core(seller, 'GET', '/notifications')).data;
    assert.deepEqual(notices.data.map((n) => n.title).sort(), ['1 follow-up(s) due', 'Contract ending: Reminder Works'], 'each is sent once');
    assert.equal(notices.unread, 2);
    assert.equal((await core(other, 'GET', '/notifications')).data.data.length, 0);
    await core(seller, 'POST', '/notifications/read');
    assert.equal((await core(seller, 'GET', '/notifications')).data.unread, 0);
});

test('Quotation versions, hiring from an application and department lists', async () => {
    const admin = (await api('POST', '/api/auth/login', { body: ADMIN, ip: '203.0.113.12' })).data.token;
    const f = (method, url, body) => api(method, `/api/admin/fin${url}`, { token: admin, body });
    const branch = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data.find((b) => b.code === 'KW');
    const customer = (await f('POST', '/parties', { kind: 'customer', name: 'Version Client' })).data.data;
    const quote = (await f('POST', '/documents', { kind: 'quote', branch: branch._id, customer: customer._id, date: '2026-06-02', lines: [{ description: 'Build', qty: 1, rate: '50' }] })).data.data;
    const first = (await f('POST', `/documents/${quote._id}/issue`)).data.data.number;
    const draft = (await f('POST', `/documents/${quote._id}/revise`)).data.data;
    assert.equal((await f('POST', `/documents/${quote._id}/revise`)).status, 409);
    assert.equal((await f('POST', `/documents/${draft._id}/issue`)).data.data.number, `${first}-R2`);
    assert.equal((await f('GET', `/documents/${quote._id}`)).data.data.status, 'superseded');
    assert.equal((await f('POST', `/documents/${quote._id}/convert`)).status, 400);
    const third = (await f('POST', `/documents/${draft._id}/revise`)).data.data;
    assert.equal((await f('POST', `/documents/${third._id}/issue`)).data.data.number, `${first}-R3`);

    const hr = (method, url, body) => api(method, `/api/admin/hr${url}`, { token: admin, body });
    const lists = (await hr('PUT', '/lists', { departments: ['Engineering', ' '], designations: ['Architect'] })).data.data;
    assert.deepEqual(lists.departments, ['Engineering']);
    assert.ok((await hr('GET', '/meta')).data.data.designations.includes('Architect'));

    const form = new FormData();
    const fields = { candidateType: 'Fresher', board: 'careers', dateOfBirth: '1995-04-10', country: 'India', state: 'Karnataka', city: 'Mysuru', gender: 'male', firstName: 'Hired', lastName: 'Person', email: 'hired@example.com', phone: '9999999999', qualification: 'B.E.', experience: '2 years', position: 'Developer', consent: 'true' };
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    ['resume', 'degreeCertificate'].forEach((k) => form.append(k, new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'cv.pdf'));
    const applied = await api('POST', '/api/applications', { form });
    assert.equal(applied.status, 201, JSON.stringify(applied.data));
    const found = (await api('GET', '/api/admin/applications?q=hired@example.com', { token: admin })).data.data[0];
    assert.equal((await hr('POST', `/employees/from-application/${found._id}`, { branch: branch._id })).status, 400);
    await api('PATCH', `/api/admin/applications/${found._id}`, { token: admin, body: { status: 'hired' } });
    const made = await hr('POST', `/employees/from-application/${found._id}`, { branch: branch._id });
    assert.equal(made.status, 201);
    assert.equal((await hr('POST', `/employees/from-application/${found._id}`, { branch: branch._id })).data.data._id, made.data.data._id);
    const record = (await hr('GET', `/employees/${made.data.data._id}`)).data.data;
    assert.deepEqual([record.name, record.personalEmail, record.designation], ['Hired Person', 'hired@example.com', 'Developer']);
});

test('Finance: saved services and accounts, exchange rates and approval limits', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.13' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data.find((b) => b.code === 'IN');
    const make = async (name, role, extra = {}) => {
        const user = { name, email: `lim.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id, ...extra };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const clerk = await make('Clerk', 'accountant');
    const boss = await make('Boss', 'finance_manager');
    const manager = await make('Lead', 'department_manager');
    const staff = await make('Staff', 'employee', { reportsTo: manager.id });
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Staff', branch: branch._id, user: staff.id } });
    const f = (who, method, url, body) => api(method, `/api/admin/fin${url}`, { token: who.token, body });

    const company = { services: [{ name: 'Audit day', hsn: '998314', rate: 5000, taxRate: 18 }], bankAccounts: [{ label: 'USD account', details: 'Bank B, 222' }], issueLimit: 100000, managerClaimLimit: 500 };
    assert.equal((await f(boss, 'PUT', `/company/${branch._id}`, company)).status, 200);
    assert.equal((await f(clerk, 'POST', '/rates', { from: 'USD', to: 'INR', date: '2026-01-01', rate: 80 })).status, 403);
    assert.equal((await f(boss, 'POST', '/rates', { from: 'USD', to: 'INR', date: '2026-01-01', rate: 80 })).status, 201);

    const customer = (await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'Dollar Client', country: 'US' })).data.data;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: branch.timezone }).format(new Date());
    const draft = (rate) => f(clerk, 'POST', '/documents', { branch: branch._id, customer: customer._id, date: today, currency: 'USD', bankAccount: 'USD account', lines: [{ description: 'Audit day', qty: 1, rate }] });
    const small = (await draft('1000')).data.data;
    const view = (await f(clerk, 'GET', `/documents/${small._id}`)).data.data;
    assert.deepEqual([view.rate, view.baseTotal, view.seller.bankDetails], [80, 80000, 'Bank B, 222']);
    assert.equal((await f(boss, 'POST', `/documents/${small._id}/issue`)).status, 200);
    await f(boss, 'POST', '/rates', { from: 'USD', to: 'INR', date: today, rate: 90 });
    assert.equal((await f(clerk, 'GET', `/documents/${small._id}`)).data.data.rate, 80, 'an issued document keeps its rate');
    const big = (await draft('2000')).data.data;
    assert.match((await f(boss, 'POST', `/documents/${big._id}/issue`)).data.error, /Super Admin/);
    assert.equal((await f({ token: admin }, 'POST', `/documents/${big._id}/issue`)).status, 200);

    const claim = async (amount) => {
        const form = new FormData();
        Object.entries({ date: today, category: 'Travel', description: 'Trip', amount }).forEach(([k, v]) => form.append(k, v));
        return (await api('POST', '/api/admin/fin/claims', { token: staff.token, form })).data.data._id;
    };
    const high = await claim('900');
    assert.match((await f(manager, 'PATCH', `/claims/${high}`, { status: 'approved' })).data.error, /Finance has to approve/);
    assert.equal((await f(boss, 'PATCH', `/claims/${high}`, { status: 'approved' })).status, 200);
    assert.equal((await f(manager, 'PATCH', `/claims/${await claim('400')}`, { status: 'approved' })).status, 200);
    await f(boss, 'PUT', `/company/${branch._id}`, { issueLimit: 0, managerClaimLimit: 0 });
});

test('Document expiry is announced once to HR and to the employee', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.14' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data.find((b) => b.code === 'KW');
    const make = async (name, role) => {
        const user = { name, email: `doc.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const officer = await make('Huda', 'hr');
    const worker = await make('Wail', 'employee');
    const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Wail', branch: branch._id, user: worker.id } })).data.data;
    const form = new FormData();
    form.append('type', 'visa');
    form.append('title', 'Work visa');
    form.append('expiresOn', new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
    form.append('file', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'visa.pdf');
    assert.equal((await api('POST', `/api/admin/hr/employees/${employee._id}/documents`, { token: admin, form })).status, 201);
    await api('POST', '/api/admin/core/reminders', { token: admin });
    await api('POST', '/api/admin/core/reminders', { token: admin });
    const titles = async (who) => (await api('GET', '/api/admin/core/notifications', { token: who.token })).data.data.map((n) => n.title);
    assert.equal((await titles(officer)).filter((t) => t === 'Document expiring: Wail').length, 1);
    assert.deepEqual(await titles(worker), ['Your document is expiring']);
});

test('Payroll: structures, rules, unpaid leave, approval, payslips and bank file', async () => {
    const { work, gratuity } = require('../src/services/payroll');
    const rules = [{ name: 'PF', payer: 'employee', base: 'basic', percent: 10, fixed: 0, ceiling: 15000, grossFrom: 0, grossUpTo: 0 }, { name: 'PT', payer: 'employee', base: 'gross', percent: 0, fixed: 200, ceiling: 0, grossFrom: 25000, grossUpTo: 0 }];
    const slip = work({ components: [{ name: 'Basic', type: 'earning', amount: 2000000 }, { name: 'HRA', type: 'earning', amount: 1000000 }], factor: 1, rules, currency: 'INR' });
    assert.deepEqual([slip.gross, slip.totalDeductions, slip.net], [3000000, 170000, 2830000]);
    assert.deepEqual(gratuity(2600000, '2018-01-01', '2026-06-01', { daysFirst: 15, tierYears: 5, daysAfter: 30, monthDays: 26, minYears: 5 }), { years: 8, amount: 16500000 });

    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.15' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'PY', name: 'Pay Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `pay.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const officer = await make('Hema', 'hr');
    const boss = await make('Fay', 'finance_manager');
    const worker = await make('Will', 'employee');
    const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Will', branch: branch._id, user: worker.id, joinedOn: '2024-01-01' } })).data.data;
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'No Salary', branch: branch._id } });
    const unpaid = (await api('POST', '/api/admin/hr/leave-types', { token: admin, body: { name: 'Loss of pay', paid: false, branch: branch._id } })).data.data;
    const leave = (await api('POST', '/api/admin/hr/leave', { token: admin, body: { employee: employee._id, type: unpaid._id, from: '2026-06-01', to: '2026-06-03' } }));
    assert.equal(leave.status, 201, JSON.stringify(leave.data));
    await api('PATCH', `/api/admin/hr/leave/${leave.data.data._id}`, { token: admin, body: { status: 'approved' } });

    const p = (who, method, url, body) => api(method, `/api/admin/pay${url}`, { token: who.token, body });
    assert.equal((await p(worker, 'GET', '/setup')).status, 403);
    const components = [{ name: 'Basic', type: 'earning', amount: 30000 }, { name: 'Allowance', type: 'earning', amount: 15000 }];
    assert.equal((await p(officer, 'PUT', `/structures/${employee._id}`, { components })).status, 200);
    assert.equal((await p(officer, 'PUT', `/settings/${branch._id}`, { rules })).status, 403);
    assert.equal((await p(boss, 'PUT', `/settings/${branch._id}`, { rules, divisor: '30' })).status, 200);

    const made = await p(officer, 'POST', '/runs', { branch: branch._id, month: '2026-06' });
    assert.equal(made.status, 201, JSON.stringify(made.data));
    assert.deepEqual(made.data.data.skipped, ['No Salary']);
    const id = made.data.data._id;
    assert.equal((await p(officer, 'POST', '/runs', { branch: branch._id, month: '2026-06' })).status, 409);
    let [item] = (await p(boss, 'GET', `/runs/${id}`)).data.data.items;
    assert.deepEqual([item.unpaidDays, item.days, item.gross, item.net], [3, 27, 40500, 38800]);
    await p(officer, 'PUT', `/runs/${id}/extras/${employee._id}`, { extras: [{ name: 'Advance', type: 'deduction', amount: 800 }] });
    await p(officer, 'POST', `/runs/${id}/recalculate`);
    [item] = (await p(boss, 'GET', `/runs/${id}`)).data.data.items;
    assert.equal(item.net, 38000, 'extras survive recalculation');
    assert.equal((await p(worker, 'GET', '/mine')).data.data.length, 0, 'drafts are not payslips');
    assert.equal((await p(officer, 'POST', `/runs/${id}/approve`)).status, 403);
    assert.equal((await p(boss, 'GET', `/runs/${id}/bank`)).status, 400);
    assert.equal((await p(boss, 'POST', `/runs/${id}/approve`)).status, 200);
    assert.equal((await p(officer, 'PUT', `/runs/${id}/extras/${employee._id}`, { extras: [] })).status, 400);
    assert.equal((await p(worker, 'GET', '/mine')).data.data[0].net, 38000);
    assert.match((await p(boss, 'GET', `/runs/${id}/bank`)).data, /Will/);
    assert.equal((await p(boss, 'POST', `/runs/${id}/paid`, { date: '2026-07-01' })).status, 200);
});

test('Dashboard, assets, reviews, training, timesheets, exit, targets and attendance import', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.16' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('GET', '/api/admin/core/branches', { token: admin })).data.data.find((b) => b.code === 'IN');
    const make = async (name, role, extra = {}) => {
        const user = { name, email: `ex.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id, ...extra };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const lead = await make('Meena', 'department_manager');
    const dev = await make('Devan', 'employee', { reportsTo: lead.id });
    const person = async (name, user) => (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name, branch: branch._id, user, joinedOn: '2020-01-01' } })).data.data;
    await person('Meena', lead.id);
    const devan = await person('Devan', dev.id);
    const h = (who, method, url, body) => api(method, `/api/admin/hr${url}`, { token: who.token, body });
    const boss = { token: admin };
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: branch.timezone }).format(new Date());

    const board = (await api('GET', '/api/admin/core/dashboard', { token: admin })).data.data;
    assert.ok(board.hr.branches.some((b) => b.headcount > 0) && board.money.base && Array.isArray(board.sales.rows));
    const mine = (await api('GET', '/api/admin/core/dashboard', { token: dev.token })).data.data;
    assert.deepEqual(Object.keys(mine).sort(), ['me', 'tasks'], 'an employee sees only their own work');
    assert.deepEqual(mine.tasks, []);
    assert.deepEqual([board.money.trend.length, board.hr.attendance.length, board.sales.stages.length > 0, Boolean(board.system)], [6, 14, true, true]);

    const asset = (await h(boss, 'POST', '/assets', { branch: branch._id, tag: 'LT-1', name: 'Laptop' })).data.data;
    assert.equal((await h(boss, 'POST', '/assets', { branch: branch._id, tag: 'LT-1', name: 'Other' })).status, 409);
    assert.equal((await h(boss, 'POST', `/assets/${asset._id}/move`, { employee: devan._id })).status, 200);
    assert.equal((await h(boss, 'POST', `/assets/${asset._id}/move`, { employee: devan._id })).status, 400);

    assert.equal((await h(lead, 'POST', '/reviews', { employee: devan._id, cycle: '2026 H1', goals: [{ text: 'Ship', weight: 100 }] })).status, 201);
    const [review] = (await h(dev, 'GET', '/reviews')).data.data;
    await h(dev, 'PATCH', `/reviews/${review._id}`, { ratings: [4], comment: 'Done' });
    await h(lead, 'PATCH', `/reviews/${review._id}`, { ratings: [3] });
    const [closed] = (await h(dev, 'GET', '/reviews')).data.data;
    assert.deepEqual([closed.status, closed.goals[0].selfRating, closed.goals[0].rating], ['closed', 4, 3]);

    assert.equal((await h(boss, 'POST', '/training', { title: 'Safety', date: today, attendees: [{ employee: devan._id }] })).status, 201);
    assert.equal((await h(dev, 'GET', '/training')).data.data.length, 1);

    assert.equal((await h(dev, 'POST', '/timesheets', { date: today, project: 'Portal', hours: 6 })).status, 201);
    assert.equal((await h(dev, 'POST', '/timesheets', { date: today, project: 'Portal', hours: 20 })).status, 400);
    const [sheet] = (await h(lead, 'GET', '/timesheets')).data.data;
    assert.equal((await h(dev, 'PATCH', `/timesheets/${sheet._id}`, { status: 'approved' })).status, 403);
    assert.equal((await h(lead, 'PATCH', `/timesheets/${sheet._id}`, { status: 'approved' })).status, 200);
    const customer = (await api('POST', '/api/admin/fin/parties', { token: admin, body: { kind: 'customer', name: 'Hours Client', country: 'IN', state: 'Karnataka' } })).data.data;
    assert.equal((await h(lead, 'POST', '/timesheets/invoice', { project: 'Portal', customer: customer._id, rate: 1000 })).status, 403);
    const billed = await h(boss, 'POST', '/timesheets/invoice', { project: 'Portal', customer: customer._id, rate: 1000 });
    assert.equal(billed.status, 201, JSON.stringify(billed.data));
    assert.equal((await h(boss, 'POST', '/timesheets/invoice', { project: 'Portal', customer: customer._id, rate: 1000 })).status, 400);

    const imported = await h(boss, 'POST', '/attendance/import', { rows: [{ code: devan.code, date: '2026-03-02', in: '09:30', out: '18:00' }, { code: 'NOPE', date: '2026-03-02', in: '09:00' }] });
    assert.deepEqual([imported.data.data.done, imported.data.data.skipped], [1, 1]);

    await api('PUT', `/api/admin/pay/structures/${devan._id}`, { token: admin, body: { components: [{ name: 'Basic', type: 'earning', amount: 26000 }] } });
    await api('PUT', `/api/admin/pay/settings/${branch._id}`, { token: admin, body: { gratuity: { daysFirst: 15, tierYears: 5, daysAfter: 15, monthDays: 26, minYears: 5 } } });
    assert.equal((await h(boss, 'POST', '/exits', { employee: devan._id, resignedOn: today, lastDay: today })).status, 201);
    const [exit] = (await h(boss, 'GET', '/exits')).data.data;
    assert.match(exit.settlement[0].name, /End of service \(\d+ years\)/);
    assert.equal((await h(boss, 'PATCH', `/exits/${exit._id}`, { close: true })).status, 400);
    const done = exit.clearance.map((c) => ({ ...c, done: true }));
    assert.match((await h(boss, 'PATCH', `/exits/${exit._id}`, { clearance: done, close: true })).data.error, /assets/);
    await h(boss, 'POST', `/assets/${asset._id}/move`, { action: 'return' });
    assert.equal((await h(boss, 'PATCH', `/exits/${exit._id}`, { clearance: done, close: true })).status, 200);
    assert.equal((await h(boss, 'GET', `/employees/${devan._id}`)).data.data.status, 'exited');

    const month = today.slice(0, 7);
    assert.equal((await api('POST', '/api/admin/crm/targets', { token: admin, body: { user: lead.id, month, currency: 'INR', amount: 100000 } })).status, 201);
    assert.equal((await api('GET', '/api/admin/crm/targets', { token: admin })).data.data[0].won, 0);
});

test('Finance: bank matching, budgets, books that balance and e-invoice', async () => {
    const admin = (await api('POST', '/api/auth/login', { body: ADMIN, ip: '203.0.113.17' })).data.token;
    const made = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'BK', name: 'Books Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const f = (method, url, body) => api(method, `/api/admin/fin${url}`, { token: admin, body });
    await f('PUT', `/company/${made._id}`, { legalName: 'Books Pvt Ltd', taxId: '29ABCDE1234F1Z5', state: 'Karnataka', city: 'Mysuru', pincode: '570001', prefix: 'BK' });
    const customer = (await f('POST', '/parties', { kind: 'customer', name: 'Ledger Client', country: 'IN', state: 'Karnataka', taxId: '29AAAAA0000A1Z5', city: 'Mysuru', pincode: '570002', address: 'Main Road' })).data.data;
    const invoice = (await f('POST', '/documents', { branch: made._id, customer: customer._id, date: '2026-04-05', lines: [{ description: 'Work', hsn: '998314', qty: 1, rate: '1000', taxRate: 18 }] })).data.data;
    await f('POST', `/documents/${invoice._id}/issue`);
    await f('POST', `/documents/${invoice._id}/payments`, { date: '2026-04-10', amount: '1080', tds: '100' });
    const vendor = (await f('POST', '/parties', { kind: 'vendor', name: 'Books Vendor' })).data.data;
    await f('POST', '/bills', { branch: made._id, vendor: vendor._id, billNo: 'B-1', date: '2026-04-06', category: 'Software', amount: '200', tax: '36' });

    const statement = [{ date: '2026-04-11', description: 'NEFT in', amount: '1080' }, { date: '2026-04-12', description: 'Charges', amount: '-5' }];
    const first = (await f('POST', '/bank/import', { branch: made._id, rows: statement })).data.data;
    assert.deepEqual([first.added, first.matched], [2, 1]);
    assert.equal((await f('POST', '/bank/import', { branch: made._id, rows: statement })).data.data.added, 0);
    const bank = (await f('GET', `/bank?branch=${made._id}`)).data.data;
    const charge = bank.lines.find((l) => l.amount === -5);
    assert.equal((await f('PATCH', `/bank/${charge._id}`, { note: 'Bank charges' })).status, 200);

    assert.equal((await f('POST', '/budgets', { branch: made._id, category: 'Software', from: '2026-04-01', to: '2027-03-31', amount: '500' })).status, 201);
    assert.equal((await f('GET', '/budgets')).data.data[0].spent, 200);

    assert.equal((await f('POST', '/journals', { branch: made._id, date: '2026-04-12', memo: 'Charges', lines: [{ account: 'Bank charges', debit: '5' }, { account: 'Bank', credit: '4' }] })).status, 400);
    assert.equal((await f('POST', '/journals', { branch: made._id, date: '2026-04-12', memo: 'Charges', lines: [{ account: 'Bank charges', debit: '5' }, { account: 'Bank', credit: '5' }] })).status, 201);
    const books = (await f('GET', `/books?branch=${made._id}&from=2026-04-01&to=2027-03-31`)).data.data;
    const sum = (key) => Math.round(books.trial.reduce((t, r) => t + r[key], 0) * 100) / 100;
    assert.equal(sum('debit'), sum('credit'));
    assert.equal(books.profitAndLoss.profit, 795);
    assert.equal(books.balanceSheet.totalAssets, books.balanceSheet.totalLiabilitiesAndEquity);

    const json = await f('GET', `/documents/${invoice._id}/einvoice`);
    assert.equal(json.status, 200, JSON.stringify(json.data));
    assert.deepEqual([json.data[0].DocDtls.Dt, json.data[0].ValDtls.TotInvVal, json.data[0].ItemList[0].CgstAmt], ['05/04/2026', 1180, 90]);
    assert.equal((await f('PUT', `/documents/${invoice._id}/irn`, { irn: 'short' })).status, 400);
    assert.equal((await f('PUT', `/documents/${invoice._id}/irn`, { irn: 'a'.repeat(64), ackNo: '1', qr: 'signed' })).status, 200);
});

test('Email: written from a record, switched automatic mail and the log', async () => {
    const admin = (await api('POST', '/api/auth/login', { body: ADMIN, ip: '10.9.0.1' })).data.token;
    const core = (method, url, body) => api(method, `/api/admin/core${url}`, { token: admin, body });
    const settle = () => new Promise((r) => setTimeout(r, 500));
    const logged = async (subject) => (await core('GET', '/email/log')).data.data.filter((m) => m.subject.includes(subject));

    const lead = (await api('POST', '/api/admin/crm/leads', { token: admin, body: { companyName: 'Mail Co', email: 'buyer@mail.test', contactPerson: 'Bo' } })).data.data;
    const view = (await core('GET', `/email?type=lead&id=${lead._id}`)).data.data;
    assert.deepEqual(view.addresses, [{ email: 'buyer@mail.test', name: 'Bo' }]);
    const write = (to) => core('POST', '/email', { type: 'lead', id: lead._id, to, subject: 'Proposal', message: 'Hello <b>Bo</b>' });
    assert.equal((await write('someone@else.test')).status, 400, 'only addresses on the record');
    assert.equal((await write('buyer@mail.test')).status, 200);
    const [sent] = (await core('GET', `/email?type=lead&id=${lead._id}`)).data.data.history;
    assert.deepEqual([sent.status, sent.auto, sent.body], ['sent', false, 'Hello <b>Bo</b>']);
    const activities = (await api('GET', `/api/admin/crm/leads/${lead._id}`, { token: admin })).data.data.activities;
    assert.ok(activities.some((a) => a.type === 'email'));

    const form = new FormData();
    Object.entries({ type: 'lead', id: lead._id, to: 'buyer@mail.test', subject: 'With file', message: 'See attached' }).forEach(([k, v]) => form.append(k, v));
    form.append('file', new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'offer.pdf');
    assert.equal((await api('POST', '/api/admin/core/email', { token: admin, form })).status, 200);
    assert.equal((await logged('With file'))[0].attachment, 'offer.pdf');

    // Someone without access to the record can neither read nor write from it.
    await api('POST', '/api/admin/users', { token: admin, body: { name: 'No Crm', email: 'nocrm@test.local', role: 'recruiter', password: 'CrmPassword123' } });
    const other = (await api('POST', '/api/auth/login', { body: { email: 'nocrm@test.local', password: 'CrmPassword123' }, ip: '10.9.0.2' })).data.token;
    assert.equal((await api('GET', `/api/admin/core/email?type=lead&id=${lead._id}`, { token: other })).status, 404);
    assert.equal((await api('GET', '/api/admin/core/email/log', { token: other })).status, 403);
    await settle();
    assert.equal((await logged('account is ready')).filter((m) => m.to === 'nocrm@test.local').length, 1);

    // External automatic mail is off until switched on.
    const autos = (await core('GET', '/email/settings')).data.data.autos;
    assert.equal(autos.find((a) => a.key === 'document_issued').on, false);
    await core('PUT', '/email/settings', { autos: { document_issued: true, payment_receipt: true, overdue_reminder: true } });
    const f = (method, url, body) => api(method, `/api/admin/fin${url}`, { token: admin, body });
    const branch = (await core('GET', '/branches')).data.data.find((b) => b.code === 'KW');
    const customer = (await f('POST', '/parties', { kind: 'customer', name: 'Auto Client', email: 'auto@mail.test' })).data.data;
    const today = new Date().toISOString().slice(0, 10);
    const invoice = async (date, dueDate) => {
        const doc = (await f('POST', '/documents', { branch: branch._id, customer: customer._id, date, dueDate, lines: [{ description: 'Care', qty: 1, rate: '10' }] })).data.data;
        assert.equal((await f('POST', `/documents/${doc._id}/issue`)).status, 200);
        return doc;
    };
    const first = await invoice(today, '');
    await settle();
    assert.equal((await logged('Invoice ')).filter((m) => m.to === 'auto@mail.test').length, 1);
    await f('POST', `/documents/${first._id}/payments`, { date: today, amount: '4' });
    await settle();
    assert.equal((await logged('Payment received'))[0].to, 'auto@mail.test');

    await f('PATCH', `/parties/${customer._id}`, { email: '' });
    const late = await invoice(today, today);
    await f('PATCH', `/parties/${customer._id}`, { email: 'auto@mail.test' });
    // Due dates cannot be before the invoice, so move this one into the past directly.
    const db = await mongoose.createConnection(mongo.getUri('kamtest')).asPromise();
    await db.collection('fin_documents').updateOne({ _id: new mongoose.Types.ObjectId(late._id) }, { $set: { dueDate: '2020-01-01' } });
    await db.close();
    await core('POST', '/reminders');
    await core('POST', '/reminders');
    await settle();
    assert.equal((await logged('Payment reminder: invoice')).filter((m) => m.to === 'auto@mail.test').length, 1, 'once a week at most');
    assert.equal((await core('POST', '/email/test')).status, 200);
});

test('Gap batch: leaver login, password reset, loans, tax, advances, imports, check-in, search, announcements, PDF', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.90' })).data.token;
    const admin = await signIn(ADMIN);
    const call = (method, url, body, token = admin) => api(method, url, { token, body });
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);
    const branch = (await call('POST', '/api/admin/core/branches', { code: 'GP', name: 'Gap Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [] })).data.data;
    const account = { name: 'Gap Person', email: 'gap@test.local', password: 'CrmPassword123', role: 'employee', branch: branch._id };
    const userId = (await call('POST', '/api/admin/users', account)).data.data._id;
    const employee = (await call('POST', '/api/admin/hr/employees', { name: 'Gap Person', branch: branch._id, user: userId, joinedOn: '2026-01-01' })).data.data;
    const staff = await signIn(account);

    // Where check-in is allowed.
    await call('PATCH', '/api/admin/core/branches/' + branch._id, { officeLocation: { lat: 12.97, lng: 77.59, radius: 200 } });
    assert.equal((await call('POST', '/api/admin/hr/attendance/punch', {}, staff)).status, 403);
    assert.equal((await call('POST', '/api/admin/hr/attendance/punch', { lat: 13.5, lng: 77.59 }, staff)).status, 403);
    assert.equal((await call('POST', '/api/admin/hr/attendance/punch', { lat: 12.9701, lng: 77.5901 }, staff)).status, 200);

    // Salary versions, income tax and a loan.
    const put = (from, amount) => call('PUT', '/api/admin/pay/structures/' + employee._id, { from, components: [{ name: 'Basic', type: 'earning', amount }] });
    assert.equal((await put('2026-01', 100000)).status, 200);
    assert.equal((await put('2099-01', 200000)).status, 200);
    await call('PUT', '/api/admin/pay/settings/' + branch._id, { incomeTax: { slabs: [{ upTo: 600000, percent: 0 }, { upTo: 0, percent: 10 }], standardDeduction: 0, rebateUpTo: 0, cessPercent: 0 } });
    assert.equal((await call('POST', '/api/admin/pay/loans', { employee: employee._id, date: today, amount: 15000, instalment: 10000, startMonth: month })).status, 201);
    const runId = (await call('POST', '/api/admin/pay/runs', { branch: branch._id, month })).data.data._id;
    const item = (await call('GET', '/api/admin/pay/runs/' + runId)).data.data.items[0];
    assert.equal(item.gross, 100000);
    assert.deepEqual(item.deductions.map((d) => [d.name, d.amount]), [['Income tax (TDS)', 5000], ['Loan recovery', 10000]]);
    assert.equal((await call('POST', '/api/admin/pay/runs/' + runId + '/approve')).status, 200);
    assert.equal((await call('GET', '/api/admin/pay/loans')).data.data[0].balance, 5000);

    // Customers, an opening invoice and an advance set off against it.
    const parties = (await call('POST', '/api/admin/fin/parties/import', { rows: [{ name: 'Old Client', kind: 'customer', email: 'old@example.com' }, { name: 'Old Client' }, { name: '' }] })).data.data;
    assert.deepEqual([parties.added, parties.skipped.length], [1, 2]);
    const opening = (await call('POST', '/api/admin/fin/opening-invoices', { branch: branch._id, rows: [{ customer: 'Old Client', number: 'OLD-1', date: today, amount: 1000 }] })).data.data;
    assert.equal(opening.added, 1, opening.skipped.join());
    const customer = (await call('GET', '/api/admin/fin/parties')).data.data.find((p) => p.name === 'Old Client');
    assert.equal((await call('POST', '/api/admin/fin/advances', { branch: branch._id, party: customer._id, date: today, amount: 600, method: 'Bank transfer' })).status, 201);
    let list = (await call('GET', '/api/admin/fin/advances')).data;
    const advance = list.data.find((a) => a.party._id === customer._id);
    const invoice = list.targets.find((t) => t.label === 'OLD-1');
    assert.equal((await call('POST', '/api/admin/fin/advances/' + advance._id + '/apply', { target: invoice._id, amount: 700, date: today })).status, 400);
    assert.equal((await call('POST', '/api/admin/fin/advances/' + advance._id + '/apply', { target: invoice._id, amount: 400, date: today })).status, 201);
    assert.equal((await call('POST', '/api/admin/fin/payments/' + advance._id + '/void')).status, 400);
    list = (await call('GET', '/api/admin/fin/advances')).data;
    assert.equal(list.data.find((a) => a._id === advance._id).balance, 200);
    assert.equal((await call('GET', '/api/admin/fin/documents/' + invoice._id)).data.data.outstanding, 600);
    const books = (await call('GET', '/api/admin/fin/books?branch=' + branch._id + '&from=2026-01-01&to=2099-12-31')).data.data;
    assert.equal(books.balanceSheet.totalAssets, books.balanceSheet.totalLiabilitiesAndEquity);
    assert.ok(!books.profitAndLoss.income.some((r) => r.account === 'Sales'), 'opening balance is not a sale');

    const { invoicePdf } = require('../src/services/invoicePdf');
    const sample = { kind: 'invoice', number: 'X/1', date: today, currency: 'KWD', lines: [{ description: 'Work', qty: 1, rate: 1500, amount: 1500, taxRate: 0 }], subtotal: 1500, total: 1500, paid: 0, credited: 0, seller: { legalName: 'Seller' }, buyer: { name: 'Buyer' } };
    assert.equal((await invoicePdf(sample)).subarray(0, 4).toString(), '%PDF');

    const staffImport = (await call('POST', '/api/admin/hr/employees/import', { rows: [{ name: 'Sheet Hire', branch: 'GP', joinedon: '2025-04-01' }, { name: 'Nobody', branch: 'Mars' }] })).data.data;
    assert.deepEqual([staffImport.added, staffImport.skipped.length], [1, 1]);

    // Search follows permissions; announcements reach everyone.
    assert.ok((await call('GET', '/api/admin/core/search?q=Old%20Client')).data.data.some((r) => r.kind === 'Customer / vendor'));
    assert.deepEqual((await call('GET', '/api/admin/core/search?q=Old%20Client', undefined, staff)).data.data, []);
    assert.equal((await call('POST', '/api/admin/core/announcements', { title: 'Office closed Friday' }, staff)).status, 403);
    assert.equal((await call('POST', '/api/admin/core/announcements', { title: 'Office closed Friday' })).status, 201);
    assert.equal((await call('GET', '/api/admin/core/announcements', undefined, staff)).data.data[0].title, 'Office closed Friday');

    // Password reset: a link works once.
    const crypto = require('crypto');
    const db = await mongoose.createConnection(mongo.getUri('kamtest')).asPromise();
    await db.collection('users').updateOne({ _id: new mongoose.Types.ObjectId(userId) }, { $set: { reset: { hash: crypto.createHash('sha256').update('link-token').digest('hex'), expires: Date.now() + 60000 } } });
    await db.close();
    assert.equal((await api('POST', '/api/auth/reset', { body: { token: 'link-token', password: 'NewPassword456' }, ip: '203.0.113.91' })).status, 200);
    assert.equal((await api('POST', '/api/auth/reset', { body: { token: 'link-token', password: 'NewPassword456' }, ip: '203.0.113.91' })).status, 400);
    const fresh = await signIn({ email: account.email, password: 'NewPassword456' });
    assert.ok(fresh);

    // Leaving closes the login.
    assert.equal((await call('PATCH', '/api/admin/hr/employees/' + employee._id, { status: 'exited', exitedOn: '2026-01-31' })).status, 200);
    assert.equal((await api('GET', '/api/auth/me', { token: fresh })).status, 401);
});

test('profile picture: only a small JPEG, only for oneself', async () => {
    const photo = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64')}`;
    assert.equal((await api('PUT', '/api/auth/photo', { body: { photo } })).status, 401);
    for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://example.com/a.jpg', `data:image/jpeg;base64,/9j/${'A'.repeat(160000)}`]) {
        assert.equal((await api('PUT', '/api/auth/photo', { token: ctx.admin, body: { photo: bad } })).status, 400);
    }
    assert.equal((await api('PUT', '/api/auth/photo', { token: ctx.admin, body: { photo } })).status, 200);
    assert.equal((await api('GET', '/api/auth/me', { token: ctx.admin })).data.user.photo, photo);
    const list = await api('GET', '/api/admin/users', { token: ctx.admin });
    assert.ok(!JSON.stringify(list.data).includes('base64'));
    assert.equal((await api('DELETE', '/api/auth/photo', { token: ctx.admin })).status, 200);
    assert.equal((await api('GET', '/api/auth/me', { token: ctx.admin })).data.user.photo, '');
});

test('Recruitment A: manual candidates, import, duplicates, bulk and stage history', async () => {
    const call = (method, url, body, token = ctx.admin) => api(method, url, { token, body });
    const form = new FormData();
    Object.entries({ name: 'Walk In Person', phone: '91112 22333', position: 'Designer', source: 'walk_in', consent: 'true', note: 'Met at the desk' }).forEach(([k, v]) => form.append(k, v));
    const made = await api('POST', '/api/admin/applications', { token: ctx.admin, form });
    assert.equal(made.status, 201);
    const bad = new FormData();
    Object.entries({ name: 'No Consent', email: 'n@x.test', position: 'Designer' }).forEach(([k, v]) => bad.append(k, v));
    assert.equal((await api('POST', '/api/admin/applications', { token: ctx.admin, form: bad })).status, 400);

    const rows = [{ name: 'Imp One', email: 'imp1@x.test', position: 'Tester' }, { name: 'Again', phone: '9111222333', position: 'Tester' }, { name: 'Nobody', position: 'Tester' }];
    assert.equal((await call('POST', '/api/admin/applications/import', { rows, source: 'naukri' })).status, 400);
    const imported = (await call('POST', '/api/admin/applications/import', { rows, source: 'naukri', consent: true })).data.data;
    assert.equal(imported.added, 1);
    assert.equal(imported.skipped.length, 2);
    assert.equal((await call('GET', '/api/admin/applications/duplicates?phone=9111222333')).data.data.length, 1);

    const list = (await call('GET', '/api/admin/applications?source=naukri')).data.data;
    assert.equal(list.length, 1);
    const moved = await call('POST', '/api/admin/applications/bulk', { ids: [list[0]._id, made.data.data._id], status: 'offer' });
    assert.equal(moved.data.data.done, 2);
    const one = (await call('GET', `/api/admin/applications/${made.data.data._id}`)).data.data;
    assert.equal(one.status, 'offer');
    assert.equal(one.source, 'walk_in');
    assert.deepEqual(one.stageHistory.map((h) => h.status), ['pending', 'offer']);
    assert.equal((await call('POST', '/api/admin/applications/bulk', { ids: [], status: 'rejected' })).status, 400);
});

test('Recruitment B: panel, feedback, own candidates only, calendar file', async () => {
    const call = (method, url, body, token = ctx.admin) => api(method, url, { token, body });
    await call('POST', '/api/admin/users', { name: 'Ira Viewer', email: 'ira@test.local', role: 'employee', password: 'Password12345' });
    const login = async (email) => (await api('POST', '/api/auth/login', { body: { email, password: 'Password12345' } })).data.token;
    const ira = await login('ira@test.local');
    const users = (await call('GET', '/api/admin/applications/panel-users')).data.data;
    const iraId = users.find((u) => u.name === 'Ira Viewer')._id;
    const app = (await call('GET', '/api/admin/applications?source=naukri')).data.data[0];
    const at = new Date(Date.now() - 3 * 86400000).toISOString();
    assert.equal((await call('PATCH', `/api/admin/applications/${app._id}`, { interview: { round: 'interview', scheduledAt: at, panel: [iraId], meetingLink: 'http://no' } })).status, 400);
    const set = await call('PATCH', `/api/admin/applications/${app._id}`, { interview: { round: 'interview', scheduledAt: at, panel: [iraId], meetingLink: 'https://meet.example/abc' } });
    assert.equal(set.status, 200);
    const mine = (await call('GET', '/api/admin/core/interviews', undefined, ira)).data.data;
    assert.equal(mine.length, 1);
    assert.equal(mine[0].expectedCtc, undefined);
    assert.equal(mine[0].email, undefined);
    assert.equal((await call('GET', '/api/admin/applications', undefined, ira)).status, 403);
    const url = `/api/admin/core/interviews/${app._id}/${mine[0]._id}/feedback`;
    assert.equal((await call('POST', url, { skills: 9 }, ira)).status, 400);
    assert.equal((await call('POST', url, { skills: 4, communication: 5, culture: 3, recommend: true }, ira)).status, 200);
    assert.equal((await call('POST', url, { skills: 4, communication: 5, culture: 3, recommend: true })).status, 404);
    const after = (await call('GET', `/api/admin/applications/${app._id}`)).data.data.interviews[0];
    assert.equal(after.feedback.length, 1);
    const { calendarFile } = require('../src/services/customerMail');
    const ics = calendarFile({ position: 'Tester, QA' }, { _id: 'x1', round: 'interview', scheduledAt: new Date('2026-12-20T04:30:00Z'), meetingLink: 'https://meet.example/abc' }, false);
    assert.match(ics, /DTSTART:20261220T043000Z/);
    assert.match(ics, /Tester\\, QA/);
});

test('Recruitment C: offer approval, private link, accept only once', async () => {
    const call = (method, url, body, token = ctx.admin) => api(method, url, { token, body });
    const app = (await call('GET', '/api/admin/applications?source=naukri')).data.data[0];
    const base = `/api/admin/applications/${app._id}/offer`;
    const branch = (await call('GET', base)).data.branches[0];
    const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const body = { designation: 'Tester', branch: branch._id, salary: 45000, joiningDate: soon, validUntil: soon };
    assert.equal((await call('POST', base, { ...body, salary: 0 })).status, 400);
    assert.equal((await call('POST', base, { ...body, validUntil: '2020-01-01' })).status, 400);
    const made = await call('POST', base, body);
    assert.equal(made.status, 201);
    assert.match(made.data.data.letter, /Tester/);
    assert.equal((await call('POST', base, body)).status, 400);
    assert.equal((await call('POST', `${base}/action`, { action: 'send' })).status, 400);
    assert.equal((await call('POST', `${base}/action`, { action: 'approve' })).status, 200);
    const first = (await call('POST', `${base}/action`, { action: 'send' })).data.link.split('/').pop();
    const token = (await call('POST', `${base}/action`, { action: 'send' })).data.link.split('/').pop();
    assert.equal((await api('GET', `/api/offers/${first}`)).status, 404);
    const seen = await api('GET', `/api/offers/${token}`);
    assert.equal(seen.data.data.status, 'sent');
    assert.equal(seen.data.data.tokenHash, undefined);
    assert.equal((await api('POST', `/api/offers/${token}`, { body: { decision: 'accept' } })).status, 400);
    assert.equal((await api('POST', `/api/offers/${token}`, { body: { decision: 'accept', name: 'Imp One' } })).status, 200);
    assert.equal((await api('POST', `/api/offers/${token}`, { body: { decision: 'decline', name: 'Imp One' } })).status, 400);
    const after = (await call('GET', `/api/admin/applications/${app._id}`)).data.data;
    assert.equal(after.status, 'hired');
    assert.ok(!JSON.stringify(after).includes('45000'));
});

test('Recruitment D: screening questions, share-link source, tags and another job', async () => {
    const call = (method, url, body, token = ctx.admin) => api(method, url, { token, body });
    const job = (title) => call('POST', '/api/admin/jobs', { title, location: 'Bengaluru', status: 'published', board: 'careers', serviceLine: 'it-technology' });
    const first = (await job('Screened Role')).data.data;
    const second = (await job('Other Role')).data.data;
    assert.equal((await call('PUT', `/api/admin/jobs/${first._id}/questions`, { questions: [{ text: 'Pick', type: 'list', options: ['a'] }] })).status, 400);
    const saved = await call('PUT', `/api/admin/jobs/${first._id}/questions`, { questions: [{ text: 'Do you have a visa?', type: 'yesno', required: true, expected: 'Yes' }] });
    assert.equal(saved.status, 200);
    const open = await api('GET', `/api/jobs/${first._id}/questions`);
    assert.equal(open.data.data.length, 1);
    assert.equal(open.data.data[0].expected, undefined);
    assert.ok(!JSON.stringify((await api('GET', `/api/jobs/${first._id}`)).data).includes('visa'));
    assert.ok(!JSON.stringify((await call('GET', '/api/admin/jobs')).data).includes('visa'));

    const app = (await call('GET', '/api/admin/applications?source=naukri')).data.data[0];
    assert.equal((await call('PATCH', `/api/admin/applications/${app._id}`, { rating: 9 })).status, 400);
    assert.equal((await call('PATCH', `/api/admin/applications/${app._id}`, { rating: 4, inPool: true, tags: ['React', ' react ', 'Visa'] })).status, 200);
    const pool = (await call('GET', '/api/admin/applications?pool=1&tag=react')).data.data;
    assert.equal(pool.length, 1);
    assert.deepEqual(pool[0].tags, ['react', 'visa']);
    const added = await call('POST', `/api/admin/applications/${app._id}/add-to-job`, { job: second._id });
    assert.equal(added.status, 201);
    assert.equal((await call('POST', `/api/admin/applications/${app._id}/add-to-job`, { job: second._id })).status, 400);
    assert.equal((await call('GET', `/api/admin/applications/${added.data.data._id}`)).data.data.status, 'pending');
    assert.equal((await call('POST', '/api/admin/applications/bulk', { ids: [app._id], tag: 'Priority' })).data.data.done, 1);
});

test('Recruitment E: hiring request, referral and report', async () => {
    const call = (method, url, body, token = ctx.admin) => api(method, url, { token, body });
    const ira = (await api('POST', '/api/auth/login', { body: { email: 'ira@test.local', password: 'Password12345' } })).data.token;
    assert.equal((await call('GET', '/api/admin/requisitions', undefined, ira)).status, 403);
    assert.equal((await call('POST', '/api/admin/requisitions', { title: 'Dev' })).status, 400);
    const made = (await call('POST', '/api/admin/requisitions', { title: 'Dev', location: 'Bengaluru', vacancies: 2, reason: 'New project' })).data.data;
    const decided = await call('POST', `/api/admin/requisitions/${made._id}/decide`, { approve: true });
    assert.equal(decided.status, 200);
    assert.equal((await call('GET', `/api/admin/jobs/${decided.data.data.job}`)).data.data.status, 'draft');
    assert.equal((await call('POST', `/api/admin/requisitions/${made._id}/decide`, { approve: false })).status, 400);

    const open = (await call('GET', '/api/admin/core/referrals', undefined, ira)).data.jobs;
    const send = (fields) => {
        const form = new FormData();
        Object.entries(fields).forEach(([k, v]) => form.append(k, v));
        return api('POST', '/api/admin/core/referrals', { token: ira, form });
    };
    assert.equal((await send({ name: 'Ref Friend', email: 'friend@x.test', job: open[0]._id })).status, 400);
    assert.equal((await send({ name: 'Ref Friend', email: 'friend@x.test', job: open[0]._id, consent: 'true' })).status, 201);
    assert.equal((await send({ name: 'Ref Friend', email: 'friend@x.test', job: open[0]._id, consent: 'true' })).status, 400);
    const mine = (await call('GET', '/api/admin/core/referrals', undefined, ira)).data.data;
    assert.equal(mine[0].progress, 'Received');
    assert.equal(mine[0].status, undefined);

    const report = (await call('GET', '/api/admin/applications/reports')).data.data;
    assert.ok(report.total >= 4);
    assert.equal(report.funnel[0].count, report.total);
    assert.ok(report.sources.some((s) => s.name === 'referral'));
    assert.equal(report.offers.accepted, 1);
    assert.ok(!JSON.stringify(report).includes('45000'));
    assert.equal((await call('GET', '/api/admin/applications/reports?from=2000-01-01&to=2000-01-02')).data.data.total, 0);
});

test('Site content: public reads what staff save, bad input is refused', async () => {
    const call = (method, url, body, token = ctx.admin) => api(method, url, { token, body });
    assert.deepEqual((await api('GET', '/api/site')).data.data, {});
    assert.equal((await api('PUT', '/api/admin/site', { body: { company: { cin: 'X' } } })).status, 401);
    assert.equal((await call('PUT', '/api/admin/site', {})).status, 400);
    assert.equal((await call('PUT', '/api/admin/site', { emails: [{ label: 'Sales', email: 'nope' }] })).status, 400);
    assert.equal((await call('PUT', '/api/admin/site', { stats: [{ key: 'years', value: 'abc' }] })).status, 400);
    const saved = await call('PUT', '/api/admin/site', {
        company: { cin: 'U12345KA2026PTC000000', registeredOffice: '544, Bengaluru' },
        board: [{ name: 'A Person', title: 'Manager', featured: true }, { name: '' }],
        stats: [{ key: 'years', value: '22', suffix: '+', label: 'Years' }, { key: 'bogus', value: 1 }, { key: 'clients', value: '' }],
        emails: [{ label: 'General', email: 'Connect@Example.com' }],
        hrTech: { ats: { intro: 'About the ATS', features: [{ title: 'Offers', desc: 'Send offers' }, { title: '' }] }, other: { intro: 'x' } },
    });
    assert.equal(saved.status, 200);
    const open = (await api('GET', '/api/site')).data.data;
    assert.equal(open.company.cin, 'U12345KA2026PTC000000');
    assert.equal(open.board.length, 1);
    assert.deepEqual(open.stats.map((s) => [s.key, s.value]), [['years', 22], ['clients', null]]);
    assert.equal(open.emails[0].email, 'connect@example.com');
    assert.equal(open.hrTech.ats.features.length, 1);
    assert.equal(open.hrTech.other, undefined);
    const ira = (await api('POST', '/api/auth/login', { body: { email: 'ira@test.local', password: 'Password12345' } })).data.token;
    assert.equal((await call('PUT', '/api/admin/site', { company: { cin: 'Y' } }, ira)).status, 403);
    assert.equal((await api('GET', '/api/site')).data.data.company.cin, 'U12345KA2026PTC000000');
});

test('HRM A: shifts, roster, half-day lateness and overtime into pay and comp-off', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.31' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'SH', name: 'Shift Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `shift.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const officer = await make('Hana', 'hr');
    const worker = await make('Wes', 'employee');
    const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Wes', branch: branch._id, user: worker.id, joinedOn: '2024-01-01' } })).data.data;
    const h = (who, method, url, body) => api(method, `/api/admin/hr${url}`, { token: who.token || who, body });

    assert.equal((await h(worker, 'POST', '/shifts', { name: 'Late', branch: branch._id, start: '12:00', end: '20:00' })).status, 403);
    assert.equal((await h(officer, 'POST', '/shifts', { name: 'Bad', branch: branch._id, start: '25:00', end: '20:00' })).status, 400);
    assert.equal((await h(officer, 'POST', '/shifts', { name: 'Same', branch: branch._id, start: '10:00', end: '10:00' })).status, 400);
    const shift = (await h(officer, 'POST', '/shifts', { name: 'Late', branch: branch._id, start: '12:00', end: '20:00', grace: 5, halfDayAfter: 60 })).data.data;
    assert.equal((await h(officer, 'PUT', '/shifts/assign', { employees: [employee._id], shift: shift._id })).data.data.changed, 1);

    // 12:30 is late; 13:30 is late enough to count as a half day. Under the branch default (09:30) both would be late only.
    assert.equal((await h(officer, 'PUT', '/attendance', { employee: employee._id, date: '2026-06-01', in: '12:03', out: '20:00' })).status, 200);
    assert.equal((await h(officer, 'PUT', '/attendance', { employee: employee._id, date: '2026-06-02', in: '12:30', out: '20:00' })).status, 200);
    assert.equal((await h(officer, 'PUT', '/attendance', { employee: employee._id, date: '2026-06-03', in: '13:30', out: '20:00' })).status, 200);
    const db = await mongoose.createConnection(mongo.getUri('kamtest')).asPromise();
    const marks = (await db.collection('hr_attendance').find({ employee: new mongoose.Types.ObjectId(employee._id) }).sort({ date: 1 }).toArray()).map((a) => [a.late, a.short]);
    await db.close();
    assert.deepEqual(marks, [[false, false], [true, false], [true, true]]);

    // A day off on the roster shows as a weekly off, and a rostered Saturday as a working day.
    assert.equal((await h(officer, 'PUT', '/roster', { employees: [employee._id], from: '2026-06-04', to: '2026-06-05', shift: 'off' })).status, 200);
    assert.equal((await h(officer, 'PUT', '/roster', { employees: [employee._id], from: '2026-06-06', to: '2026-06-06', shift: shift._id })).status, 200);
    assert.equal((await h(officer, 'PUT', '/roster', { employees: [employee._id], from: '2026-06-07', to: '2026-06-01', shift: 'off' })).status, 400);
    const roster = (await h(officer, 'GET', '/roster?month=2026-06')).data.data.rows.find((r) => r.code === employee.code);
    assert.equal(roster.entries['2026-06-04'], 'off');
    assert.equal(roster.entries['2026-06-06'], shift._id);
    const register = (await h(officer, 'GET', '/register?month=2026-06')).data.data.rows.find((r) => r.code === employee.code);
    assert.equal(register.marks[3], 'W');
    assert.equal(register.marks[5], 'A', 'a rostered Saturday is a working day');
    assert.equal((await h(worker, 'GET', '/roster?month=2026-06')).status, 403);

    // Overtime: own only, no duplicates, comp-off needs four hours, someone else decides.
    assert.equal((await h(worker, 'POST', '/overtime', { date: '2026-06-02', hours: 4, payout: 'pay', reason: 'Release' })).status, 201);
    assert.equal((await h(worker, 'POST', '/overtime', { date: '2026-06-02', hours: 1 })).status, 409);
    assert.equal((await h(worker, 'POST', '/overtime', { date: '2026-06-08', hours: 2, payout: 'compoff' })).status, 400);
    assert.equal((await h(worker, 'POST', '/overtime', { date: '2999-01-01', hours: 2 })).status, 400);
    const full = (await h(worker, 'POST', '/overtime', { date: '2026-06-09', hours: 8, payout: 'compoff' })).data.data;
    const listed = (await h(worker, 'GET', '/overtime?month=2026-06')).data.data;
    assert.equal(listed.rows.length, 2);
    assert.equal(listed.waiting.length, 0);
    assert.equal((await h(worker, 'PATCH', `/overtime/${full._id}`, { status: 'approved' })).status, 403);
    assert.equal((await h(officer, 'GET', '/overtime?month=2026-06')).data.data.waiting.length, 2);
    for (const row of (await h(officer, 'GET', '/overtime?month=2026-06')).data.data.waiting) {
        assert.equal((await h(officer, 'PATCH', `/overtime/${row._id}`, { status: 'approved' })).status, 200);
        assert.equal((await h(officer, 'PATCH', `/overtime/${row._id}`, { status: 'rejected' })).status, 409);
    }
    const summary = (await h(worker, 'GET', '/leave/summary')).data.data;
    assert.equal(JSON.stringify(summary).includes('Comp off'), true);

    // Pay: nothing is paid until a multiplier is set; then 4 h x (30000 / 30 / 8) x 1.5 = 750.
    const pay = (who, method, url, body) => api(method, `/api/admin/pay${url}`, { token: who.token || who, body });
    assert.equal((await pay(admin, 'PUT', `/structures/${employee._id}`, { components: [{ name: 'Basic', type: 'earning', amount: 30000 }] })).status, 200);
    assert.equal((await pay(admin, 'PUT', `/settings/${branch._id}`, { divisor: '30' })).status, 200);
    let made = await pay(admin, 'POST', '/runs', { branch: branch._id, month: '2026-06' });
    assert.equal((await pay(admin, 'GET', `/runs/${made.data.data._id}`)).data.data.items[0].gross, 30000);
    await pay(admin, 'DELETE', `/runs/${made.data.data._id}`);
    assert.equal((await pay(admin, 'PUT', `/settings/${branch._id}`, { overtime: { multiplier: 1.5, hoursPerDay: 8 } })).status, 200);
    made = await pay(admin, 'POST', '/runs', { branch: branch._id, month: '2026-06' });
    const [item] = (await pay(admin, 'GET', `/runs/${made.data.data._id}`)).data.data.items;
    assert.deepEqual([item.gross, item.overtimeHours], [30750, 4]);
});

test('HRM B: letters, policies to acknowledge, warnings and celebrations', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.32' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'LT', name: 'Letter Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `people.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const officer = await make('Hita', 'hr');
    const worker = await make('Wren', 'employee');
    const other = await make('Olu', 'employee');
    const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Wren', branch: branch._id, user: worker.id, joinedOn: `2020-${soon.slice(5)}`, dob: `1990-${soon.slice(5)}`, designation: 'Analyst', department: 'Ops', address: '12 Main Road' } })).data.data;
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Olu', branch: branch._id, user: other.id } });
    const h = (who, method, url, body) => api(method, `/api/admin/hr${url}`, { token: who.token || who, body });

    // Letters: asked for by the employee, drafted and issued by HR, read only by the owner.
    assert.equal((await h(worker, 'POST', '/letters', { type: 'nonsense' })).status, 400);
    const asked = await h(worker, 'POST', '/letters', { type: 'address_proof', purpose: 'a bank account' });
    assert.equal(asked.status, 201);
    assert.equal((await h(worker, 'POST', '/letters', { type: 'address_proof' })).status, 409);
    const id = asked.data.data._id;
    assert.equal((await h(worker, 'GET', `/letters/${id}`)).status, 403, 'a draft is not for the employee');
    assert.equal((await h(other, 'GET', `/letters/${id}`)).status, 404);
    const draft = (await h(officer, 'GET', `/letters/${id}`)).data.data.text;
    assert.match(draft, /Wren/);
    assert.match(draft, /12 Main Road/);
    assert.match(draft, /a bank account/);
    assert.equal((await h(worker, 'POST', `/letters/${id}/issue`, { text: draft })).status, 403);
    assert.equal((await h(officer, 'POST', `/letters/${id}/issue`, { text: `${draft} __________` })).status, 400, 'blanks must be filled in');
    assert.equal((await h(officer, 'POST', `/letters/${id}/issue`, { text: draft })).status, 200);
    assert.equal((await h(officer, 'POST', `/letters/${id}/issue`, { text: draft })).status, 400);
    const issued = (await h(worker, 'GET', `/letters/${id}`)).data.data;
    assert.equal(issued.status, 'issued');
    assert.equal(issued.text, draft);
    assert.equal((await h(other, 'GET', '/letters')).data.data.rows.length, 0);

    // Policies: acknowledged per version; new wording that must be read again resets it.
    assert.equal((await h(worker, 'POST', '/policies', { title: 'Code of conduct', body: 'Be kind.' })).status, 403);
    const policy = (await h(officer, 'POST', '/policies', { title: 'Code of conduct', body: 'Be kind.' })).data.data;
    assert.equal((await h(worker, 'GET', '/policies')).data.data.rows[0].acknowledged, false);
    assert.equal((await h(worker, 'POST', `/policies/${policy._id}/acknowledge`)).status, 200);
    assert.equal((await h(worker, 'POST', `/policies/${policy._id}/acknowledge`)).status, 200);
    assert.equal((await h(worker, 'GET', '/policies')).data.data.rows[0].acknowledged, true);
    let seen = (await h(officer, 'GET', '/policies')).data.data.rows.find((p) => p._id === policy._id);
    assert.equal(seen.signed, 1);
    assert.ok(seen.pending.some((n) => n.startsWith('Olu')));
    assert.equal(seen.pending.some((n) => n.startsWith('Wren')), false);
    await h(officer, 'PATCH', `/policies/${policy._id}`, { body: 'Be kind and honest.', again: true });
    assert.equal((await h(worker, 'GET', '/policies')).data.data.rows[0].acknowledged, false);
    seen = (await h(officer, 'GET', '/policies')).data.data.rows.find((p) => p._id === policy._id);
    assert.equal(seen.signed, 0);
    await h(officer, 'PATCH', `/policies/${policy._id}`, { active: false });
    assert.equal((await h(worker, 'GET', '/policies')).data.data.rows.length, 0);

    // Warnings: HR with sensitive rights records them; the employee reads and answers only their own.
    assert.equal((await h(worker, 'POST', '/warnings', { employee: employee._id, subject: 'Late' })).status, 403);
    assert.equal((await h(officer, 'POST', '/warnings', { employee: employee._id, subject: '' })).status, 400);
    const warning = (await h(officer, 'POST', '/warnings', { employee: employee._id, subject: 'Repeated lateness', kind: 'written', details: 'Three times this month' })).data.data;
    assert.equal((await h(worker, 'GET', '/warnings')).data.data.rows.length, 1);
    assert.equal((await h(other, 'GET', '/warnings')).data.data.rows.length, 0);
    assert.equal((await h(other, 'PATCH', `/warnings/${warning._id}`, { reply: 'x' })).status, 404);
    assert.equal((await h(worker, 'PATCH', `/warnings/${warning._id}`, { reply: 'I will improve' })).status, 200);
    assert.equal((await h(officer, 'GET', '/warnings')).data.data.rows[0].employeeReply, 'I will improve');
    assert.equal((await h(worker, 'DELETE', `/warnings/${warning._id}`)).status, 403);
    assert.equal((await h(officer, 'DELETE', `/warnings/${warning._id}`)).status, 200);

    // Celebrations: name and day only.
    const party = (await h(other, 'GET', '/celebrations?days=30')).data.data;
    assert.equal(party.birthdays[0].name, 'Wren');
    assert.equal(party.anniversaries[0].years, Number(soon.slice(0, 4)) - 2020);
    assert.ok(!JSON.stringify(party).includes('1990'));
    assert.equal((await h(officer, 'GET', '/celebrations?days=1')).data.data.birthdays.some((b) => b.name === 'Wren'), false);
});

test('HRM C: helpdesk, confidential cases, probation decisions and renewals', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.33' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'HD', name: 'Help Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `case.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const officer = await make('Hema', 'hr');
    const recruiter = await make('Rex', 'recruiter');
    const worker = await make('Wick', 'employee');
    const other = await make('Opal', 'employee');
    const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const later = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
    const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Wick', branch: branch._id, user: worker.id, probationEnds: soon } })).data.data;
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Opal', branch: branch._id, user: other.id } });
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Rex', branch: branch._id, user: recruiter.id } });
    const h = (who, method, url, body) => api(method, `/api/admin/hr${url}`, { token: who.token || who, body });

    // Helpdesk
    assert.equal((await h(worker, 'POST', '/tickets', { subject: 'Payslip', message: '' })).status, 400);
    assert.equal((await h(worker, 'POST', '/tickets', { subject: 'Payslip', category: 'bogus', message: 'x' })).status, 400);
    const plain = (await h(worker, 'POST', '/tickets', { subject: 'Payslip is missing', category: 'payroll', message: 'Cannot see May' })).data.data;
    const secret = (await h(worker, 'POST', '/tickets', { subject: 'Treatment by a manager', category: 'grievance', message: 'Details' })).data.data;
    assert.equal(secret.confidential, true, 'grievances are confidential unless said otherwise');
    assert.equal((await h(other, 'GET', '/tickets')).data.data.rows.length, 0);
    assert.equal((await h(other, 'POST', `/tickets/${plain._id}/reply`, { text: 'hi' })).status, 404);
    assert.equal((await h(officer, 'GET', '/tickets')).data.data.rows.length, 2);
    assert.deepEqual((await h(recruiter, 'GET', '/tickets')).data.data.rows.map((r) => r._id), [plain._id], 'HR rights without sensitive access do not see confidential cases');
    assert.equal((await h(recruiter, 'POST', `/tickets/${secret._id}/reply`, { text: 'peek' })).status, 404);
    assert.equal((await h(officer, 'POST', `/tickets/${plain._id}/reply`, { text: 'Fixed, please check', status: 'resolved' })).status, 200);
    assert.equal((await h(worker, 'POST', `/tickets/${plain._id}/reply`, { text: 'Still missing', status: 'resolved' })).status, 200);
    const reopened = (await h(worker, 'GET', '/tickets')).data.data.rows.find((r) => r._id === plain._id);
    assert.equal(reopened.status, 'open', 'a reply from the employee opens it again');
    assert.deepEqual(reopened.thread.map((t) => t.staff), [false, true, false]);

    // Probation
    assert.equal((await h(worker, 'GET', '/probation')).status, 403);
    const list = (await h(officer, 'GET', '/probation')).data.data;
    assert.equal(list.find((e) => e.code === employee.code).days, 5);
    assert.equal((await h(officer, 'POST', `/probation/${employee._id}`, { decision: 'extend', until: '2000-01-01' })).status, 400);
    assert.equal((await h(officer, 'POST', `/probation/${employee._id}`, { decision: 'extend', until: later, note: 'Needs more time' })).status, 200);
    let row = (await h(officer, 'GET', '/probation')).data.data.find((e) => e.code === employee.code);
    assert.deepEqual([row.probationStatus, row.probationEnds], ['extended', later]);
    assert.equal((await h(officer, 'POST', `/probation/${employee._id}`, { decision: 'confirm', note: 'Well done' })).status, 200);
    assert.equal((await h(officer, 'GET', '/probation')).data.data.some((e) => e.code === employee.code), false, 'a confirmed person leaves the list');

    // Renewals: only HR with sensitive access, and progress is recorded.
    const db = await mongoose.createConnection(mongo.getUri('kamtest')).asPromise();
    const docId = (await db.collection('hr_documents').insertOne({ employee: new mongoose.Types.ObjectId(employee._id), type: 'visa', title: 'Work visa', expiresOn: soon, storedName: 'x', originalName: 'x' })).insertedId;
    await db.close();
    assert.equal((await h(worker, 'GET', '/renewals')).status, 403);
    assert.equal((await h(recruiter, 'GET', '/renewals')).status, 403);
    const due = (await h(officer, 'GET', '/renewals')).data.data.find((d) => d._id === String(docId));
    assert.equal(due.days, 5);
    assert.equal((await h(officer, 'PATCH', `/renewals/${docId}`, { renewalStatus: 'nope' })).status, 400);
    assert.equal((await h(officer, 'PATCH', `/renewals/${docId}`, { renewalStatus: 'submitted', renewalNote: 'Papers with the agent' })).status, 200);
    assert.equal((await h(officer, 'GET', '/renewals')).data.data.find((d) => d._id === String(docId)).renewalStatus, 'submitted');
});

test('HRM D: statutory statements, yearly statement, tax declarations into TDS', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.34' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'ST', name: 'Stat Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `stat.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        return { id, token: await signIn(user) };
    };
    const officer = await make('Hema', 'hr');
    const boss = await make('Fay', 'finance_manager');
    const worker = await make('Wick', 'employee');
    const other = await make('Opal', 'employee');
    const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Wick', branch: branch._id, user: worker.id, joinedOn: '2020-01-01' } })).data.data;
    await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: 'Opal', branch: branch._id, user: other.id } });
    const h = (who, method, url, body, form) => api(method, `/api/admin/hr${url}`, { token: who.token || who, body, form });
    const p = (who, method, url, body) => api(method, `/api/admin/pay${url}`, { token: who.token || who, body });
    const rules = [{ name: 'PF', payer: 'employee', base: 'basic', percent: 12, ceiling: 15000 }, { name: 'PF', payer: 'employer', base: 'basic', percent: 12, ceiling: 15000 }];
    assert.equal((await p(officer, 'PUT', `/structures/${employee._id}`, { components: [{ name: 'Basic', type: 'earning', amount: 100000 }] })).status, 200);
    const slabs = [{ percent: 10, upTo: 0 }];
    assert.equal((await p(boss, 'PUT', `/settings/${branch._id}`, { divisor: '30', rules, incomeTax: { slabs, useDeclarations: true } })).status, 200);

    const tds = async () => {
        const made = await p(officer, 'POST', '/runs', { branch: branch._id, month: '2026-06' });
        const run = (await p(boss, 'GET', `/runs/${made.data.data._id}`)).data.data;
        return { id: run._id, amount: run.items[0].deductions.find((d) => d.name === 'Income tax (TDS)')?.amount };
    };
    let run = await tds();
    assert.equal(run.amount, 10000, 'no declaration: 10% of 12 lakh, a month at a time');
    await p(officer, 'DELETE', `/runs/${run.id}`);

    // Declaration: own only, proof upload, locked once sent, checked by someone else.
    assert.equal((await h(worker, 'PUT', '/declarations', { year: 2026, items: [{ section: '80C', amount: -5 }] })).status, 400);
    const saved = await h(worker, 'PUT', '/declarations', { year: 2026, items: [{ section: '80C', description: 'PPF', amount: 150000 }] });
    assert.equal(saved.status, 200, JSON.stringify(saved.data));
    const decl = saved.data.data;
    assert.equal((await h(worker, 'POST', `/declarations/${decl._id}/submit`)).status, 200);
    assert.equal((await h(worker, 'PUT', '/declarations', { year: 2026, items: [{ section: '80C', amount: 1 }] })).status, 400, 'locked once sent');
    await h(officer, 'PATCH', `/declarations/${decl._id}`, { status: 'draft', note: 'Add the proof' });
    const form = new FormData();
    form.append('file', new Blob(['%PDF-1.4 proof'], { type: 'application/pdf' }), 'ppf.pdf');
    const itemId = (await h(worker, 'GET', '/declarations?year=2026')).data.data.mine.items[0]._id;
    assert.equal((await h(other, 'POST', `/declarations/${decl._id}/items/${itemId}/proof`, undefined, form)).status, 404);
    const proof = new FormData();
    proof.append('file', new Blob(['%PDF-1.4 proof'], { type: 'application/pdf' }), 'ppf.pdf');
    assert.equal((await h(worker, 'POST', `/declarations/${decl._id}/items/${itemId}/proof`, undefined, proof)).status, 200);
    assert.equal((await h(worker, 'POST', `/declarations/${decl._id}/submit`)).status, 200);
    assert.equal((await h(worker, 'GET', `/declarations/${decl._id}/items/${itemId}/proof`)).status, 200);
    assert.equal((await h(other, 'GET', `/declarations/${decl._id}/items/${itemId}/proof`)).status, 404);
    assert.equal((await h(worker, 'PATCH', `/declarations/${decl._id}`, { status: 'verified' })).status, 403);
    assert.equal((await h(officer, 'GET', '/declarations?year=2026')).data.data.waiting.length, 1);
    assert.equal((await h(officer, 'PATCH', `/declarations/${decl._id}`, { status: 'verified', verified: { [itemId]: 99999999 } })).status, 200);
    assert.equal((await h(officer, 'GET', '/declarations?year=2026')).data.data.waiting[0].items[0].verifiedAmount, 150000, 'cannot verify more than declared');

    run = await tds();
    assert.equal(run.amount, 8750, '(12 lakh - 1.5 lakh declared) x 10% / 12');
    assert.equal((await p(boss, 'POST', `/runs/${run.id}/approve`)).status, 200);

    // Statements from the approved run.
    assert.equal((await p(worker, 'GET', `/statutory?branch=${branch._id}&from=2026-06&to=2026-06`)).status, 403);
    assert.equal((await p(officer, 'GET', `/statutory?branch=${branch._id}&from=2026-06&to=2025-01`)).status, 400);
    const names = (await p(officer, 'GET', `/statutory?branch=${branch._id}&from=2026-04&to=2027-03`)).data.data.names;
    assert.ok(names.includes('PF') && names.includes('Income tax (TDS)'));
    const pf = (await p(officer, 'GET', `/statutory?branch=${branch._id}&from=2026-04&to=2027-03&name=PF`)).data.data;
    assert.deepEqual([pf.rows.length, pf.rows[0].employeeShare, pf.rows[0].employerShare, pf.totals.total], [1, 1800, 1800, 3600]);
    const csv = await p(officer, 'GET', `/statutory?branch=${branch._id}&from=2026-04&to=2027-03&name=PF&format=csv`);
    assert.match(csv.data, /Wick/);
    assert.equal((await p(officer, 'GET', `/statutory?branch=${branch._id}&from=2025-04&to=2026-03&name=PF`)).data.data.rows.length, 0, 'a draft or other period is not counted');
    const year = (await p(officer, 'GET', `/annual?employee=${employee._id}&year=2026`)).data.data;
    assert.deepEqual([year.months, year.gross, year.tds, year.from, year.to], [['2026-06'], 100000, 8750, '2026-04', '2027-03']);
    assert.equal((await p(worker, 'GET', '/mine/annual?year=2026')).data.data.tds, 8750);
    assert.equal((await p(other, 'GET', '/mine/annual?year=2026')).data.data.gross, 0);
    assert.equal((await p(worker, 'GET', `/annual?employee=${employee._id}`)).status, 403);
});

test('HRM E: skills, anonymous 360 feedback and the manpower plan', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.35' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'GR', name: 'Grow Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `grow.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const id = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data._id;
        const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name, branch: branch._id, user: id, department: 'Ops', joinedOn: '2024-01-01' } })).data.data;
        return { id, token: await signIn(user), employee: employee._id };
    };
    const officer = await make('Hema', 'hr');
    const subject = await make('Sol', 'employee');
    const manager = await make('Mo', 'employee');
    const peers = [await make('Pat', 'employee'), await make('Pam', 'employee')];
    const h = (who, method, url, body) => api(method, `/api/admin/hr${url}`, { token: who.token || who, body });

    // Skills
    assert.equal((await h(subject, 'POST', '/skills', { name: 'Excel' })).status, 403);
    const skill = (await h(officer, 'POST', '/skills', { name: 'Excel', category: 'Tools' })).data.data;
    assert.equal((await h(officer, 'POST', '/skills', { name: 'Excel' })).status >= 400, true, 'duplicate names are refused');
    assert.equal((await h(subject, 'PUT', '/skills/rate', { employee: subject.employee, skill: skill._id, level: 3 })).status, 200);
    assert.equal((await h(subject, 'PUT', '/skills/rate', { employee: manager.employee, skill: skill._id, level: 5 })).status, 404, 'cannot rate a colleague you cannot see');
    assert.equal((await h(subject, 'PUT', '/skills/rate', { employee: subject.employee, skill: skill._id, level: 9 })).status, 400);
    assert.equal((await h(officer, 'PUT', '/skills/rate', { employee: subject.employee, skill: skill._id, level: 4 })).status, 200);
    const row = (await h(officer, 'GET', '/skills')).data.data.rows.find((r) => r._id === subject.employee);
    assert.deepEqual(row.levels[skill._id], { level: 4, selfLevel: 3 });
    assert.equal((await h(subject, 'GET', '/skills')).data.data.rows.length, 1);

    // Feedback: asked by HR, answered without names, shown as group averages only when the group is large enough.
    const raters = [{ employee: manager.employee, relation: 'manager' }, { employee: subject.employee, relation: 'self' }, ...peers.map((p) => ({ employee: p.employee, relation: 'peer' }))];
    assert.equal((await h(subject, 'POST', '/feedback', { employee: subject.employee, title: 'H1', raters })).status, 403);
    assert.equal((await h(officer, 'POST', '/feedback', { employee: subject.employee, title: 'H1', raters: [raters[0]] })).status, 400);
    const round = (await h(officer, 'POST', '/feedback', { employee: subject.employee, title: 'H1', raters })).data.data;
    assert.equal((await h(manager, 'GET', '/feedback')).data.data.toGive.length, 1);
    assert.equal((await h(officer, 'GET', '/feedback')).data.data.toGive.length, 0);
    assert.equal((await h(manager, 'POST', `/feedback/${round._id}/respond`, { ratings: [5, 5, 5] })).status, 400);
    const good = { ratings: [4, 4, 4, 4, 4, 4], strengths: 'Reliable', improve: 'Delegate' };
    assert.equal((await h(manager, 'POST', `/feedback/${round._id}/respond`, good)).status, 200);
    assert.equal((await h(manager, 'POST', `/feedback/${round._id}/respond`, good)).status, 400, 'a second answer is refused');
    assert.equal((await h(subject, 'POST', `/feedback/${round._id}/respond`, { ...good, ratings: [5, 5, 5, 5, 5, 5] })).status, 200);
    assert.equal((await h(peers[0], 'POST', `/feedback/${round._id}/respond`, { ratings: [2, 2, 2, 2, 2, 2], strengths: 'Funny', improve: 'Late' })).status, 200);
    assert.equal((await h(subject, 'GET', '/feedback')).data.data.about.length, 0, 'results wait until the round is closed');
    assert.equal((await h(subject, 'POST', `/feedback/${round._id}/close`)).status, 403);
    assert.equal((await h(officer, 'POST', `/feedback/${round._id}/close`)).status, 200);
    const about = (await h(subject, 'GET', '/feedback')).data.data.about[0];
    const peer = about.results.groups.find((g) => g.relation === 'peer');
    assert.deepEqual([peer.count, peer.hidden], [1, true], 'one peer answer is not shown');
    assert.equal(peer.averages, undefined);
    assert.equal(JSON.stringify(about).includes('Funny'), false);
    assert.deepEqual(about.results.groups.find((g) => g.relation === 'manager').strengths, ['Reliable']);
    assert.equal(JSON.stringify(about).includes(peers[0].employee), false, 'no answer carries a rater');
    assert.equal((await h(peers[1], 'POST', `/feedback/${round._id}/respond`, good)).status, 400, 'closed rounds take no answers');

    // Manpower plan
    assert.equal((await h(officer, 'PUT', '/manpower', { rows: [{ branch: branch._id, department: 'Ops', budgeted: 8 }, { branch: branch._id, department: 'Ops', budgeted: 2 }] })).status, 400);
    assert.equal((await h(subject, 'GET', '/manpower')).status, 403);
    assert.equal((await h(officer, 'PUT', '/manpower', { rows: [{ branch: branch._id, department: 'Ops', budgeted: 8 }, { branch: branch._id, department: 'Sales', budgeted: 2 }, { branch: branch._id, department: 'Skip', budgeted: '' }] })).status, 200);
    const plan = (await h(officer, 'GET', '/manpower')).data.data.rows.filter((r) => r.branch === branch._id);
    assert.deepEqual(plan.map((r) => [r.department, r.budgeted, r.actual, r.gap]), [['Ops', 8, 5, 3], ['Sales', 2, 0, 2]]);
});

test('Finance F1-F2: statements, ageing and the GST working summary', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.41' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'AC', name: 'Acct Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `acct.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        await api('POST', '/api/admin/users', { token: admin, body: user });
        return { token: await signIn(user) };
    };
    const clerk = await make('Cleo', 'accountant');
    const boss = await make('Bo', 'finance_manager');
    const worker = await make('Wes', 'employee');
    const f = (who, method, url, body) => api(method, `/api/admin/fin${url}`, { token: who.token || who, body });
    await f(boss, 'PUT', `/company/${branch._id}`, { legalName: 'Acct Ltd', taxId: '29ABCDE1234F1Z5', state: 'Karnataka', prefix: 'AC' });
    const buyer = (await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'Registered Buyer', state: 'Karnataka', country: 'IN', taxId: '29AAAAA0000A1Z5' })).data.data;
    const walkin = (await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'Walk In', state: 'Kerala', country: 'IN' })).data.data;
    const issue = async (customer, date, rate, hsn) => {
        const d = (await f(clerk, 'POST', '/documents', { kind: 'invoice', branch: branch._id, customer: customer._id, date, dueDate: date, lines: [{ description: 'Work', hsn, qty: 1, rate, taxRate: 18 }] })).data.data;
        assert.equal((await f(boss, 'POST', `/documents/${d._id}/issue`)).status, 200);
        return d;
    };
    const first = await issue(buyer, '2026-04-10', '1000', '9983');
    const second = await issue(walkin, '2026-04-20', '500', '9983');
    assert.equal((await f(clerk, 'POST', `/documents/${first._id}/payments`, { date: '2026-04-25', amount: '1000', tds: '100' })).status, 201);

    // Statement: opening, running balance, tax deducted shown, per currency.
    assert.equal((await f(worker, 'GET', `/statement?party=${buyer._id}`)).status, 403);
    assert.equal((await f(clerk, 'GET', '/statement?party=bad')).status, 404);
    const s = (await f(clerk, 'GET', `/statement?party=${buyer._id}&from=2026-04-01&to=2026-04-30`)).data.data.currencies.INR;
    assert.deepEqual(s.rows.map((r) => [r.text, r.debit, r.credit, r.balance]), [['Invoice', 1180, 0, 1180], ['Payment received', 0, 1000, 180], ['Tax deducted at source', 0, 100, 80]]);
    assert.equal(s.closing, 80);
    const later = (await f(clerk, 'GET', `/statement?party=${buyer._id}&from=2026-05-01&to=2026-05-31`)).data.data.currencies.INR;
    assert.deepEqual([later.opening, later.rows.length, later.closing], [80, 0, 80]);

    // Ageing: balances by days past due, as of a chosen day.
    const age = (await f(clerk, 'GET', `/ageing?kind=customer&branch=${branch._id}&asOf=2026-06-10`)).data.data;
    const row = (name) => age.rows.find((r) => r.party === name);
    assert.deepEqual(row('Registered Buyer').buckets, [0, 0, 0, 80, 0]);
    assert.deepEqual(row('Walk In').buckets, [0, 0, 590, 0, 0]);
    assert.equal(age.totals[0].total, 670);
    assert.equal((await f(clerk, 'GET', `/ageing?kind=customer&branch=${branch._id}&asOf=2026-04-15`)).data.data.rows.find((r) => r.party === 'Registered Buyer').buckets[1], 1180);

    // Vendors owed
    const vendor = (await f(clerk, 'POST', '/parties', { kind: 'vendor', name: 'No Id Vendor' })).data.data;
    await f(clerk, 'POST', '/bills', { branch: branch._id, vendor: vendor._id, billNo: 'V-1', date: '2026-04-12', amount: '200', tax: '36' });
    const owed = (await f(clerk, 'GET', `/ageing?kind=vendor&branch=${branch._id}&asOf=2026-04-30`)).data.data;
    assert.equal(owed.totals[0].total, 236);
    const vs = (await f(clerk, 'GET', `/statement?party=${vendor._id}&from=2026-04-01&to=2026-04-30`)).data.data.currencies.INR;
    assert.equal(vs.closing, 236);

    // GST working summary
    assert.equal((await f(worker, 'GET', `/gst?branch=${branch._id}&from=2026-04-01&to=2026-04-30`)).status, 403);
    const g = (await f(boss, 'GET', `/gst?branch=${branch._id}&from=2026-04-01&to=2026-04-30`)).data.data;
    assert.deepEqual([g.sections.b2b.length, g.sections.b2c.length, g.sections.b2b[0].cgst], [1, 1, 90]);
    assert.deepEqual([g.summary.outputTax, g.summary.inputTax, g.summary.netPayable, g.summary.billsWithoutVendorId], [270, 36, 234, 1]);
    assert.deepEqual(g.sections.hsn.map((h) => [h.hsn, h.taxable, h.tax]), [['9983', 1500, 270]]);
    assert.equal(g.sections.rates.find((r) => r.taxType === 'inter').rate, 18);
    assert.match((await f(boss, 'GET', `/gst?branch=${branch._id}&from=2026-04-01&to=2026-04-30&section=b2b`)).data, /Registered Buyer/);
    assert.equal((await f(boss, 'GET', `/gst?branch=${branch._id}&from=2026-04-01&to=2026-04-30&section=nope`)).status, 404);
    assert.equal((await f(boss, 'GET', `/gst?branch=${branch._id}&from=2026-04-30&to=2026-04-01`)).status, 400);
});

test('Finance F3-F9: TDS, fixed assets, bill approval, debit notes, projects, year-end, exchange gain, bank rules', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.42' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'AD', name: 'Acct Two', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const make = async (name, role) => {
        const user = { name, email: `acct2.${name.toLowerCase()}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        await api('POST', '/api/admin/users', { token: admin, body: user });
        return { token: await signIn(user) };
    };
    const clerk = await make('Cleo', 'accountant');
    const boss = await make('Bo', 'finance_manager');
    const f = (who, method, url, body) => api(method, `/api/admin/fin${url}`, { token: who.token || who, body });
    const books = async (to = '2027-03-31') => (await f(boss, 'GET', `/books?branch=${branch._id}&from=2026-04-01&to=${to}`)).data.data;
    const account = (rows, name) => rows.find((r) => r.account === name);
    await f(boss, 'PUT', `/company/${branch._id}`, { legalName: 'Acct Two Ltd', taxId: '29ABCDE1234F1Z5', state: 'Karnataka', prefix: 'AD', billApprovalAbove: 5000 });
    const vendor = (await f(clerk, 'POST', '/parties', { kind: 'vendor', name: 'Big Vendor' })).data.data;
    const customer = (await f(clerk, 'POST', '/parties', { kind: 'customer', name: 'Project Client', state: 'Karnataka', country: 'IN' })).data.data;

    // Bill approval: large bills wait, the one who entered it cannot approve, payment waits.
    const small = (await f(clerk, 'POST', '/bills', { branch: branch._id, vendor: vendor._id, billNo: 'S-1', date: '2026-05-01', amount: '1000', tax: '0', project: 'Alpha' })).data.data;
    assert.equal((await f(clerk, 'POST', `/bills/${small._id}/payments`, { date: '2026-05-02', amount: '500', tds: '0' })).status, 201);
    const big = (await f(clerk, 'POST', '/bills', { branch: branch._id, vendor: vendor._id, billNo: 'B-1', date: '2026-05-03', amount: '10000', tax: '1800', project: 'Alpha' })).data.data;
    assert.equal((await f(clerk, 'POST', `/bills/${big._id}/payments`, { date: '2026-05-04', amount: '100' })).status, 400, 'waiting for approval');
    assert.equal((await f(clerk, 'POST', `/bills/${big._id}/approval`, { decision: 'approve' })).status, 403);
    assert.equal((await f(boss, 'POST', `/bills/${big._id}/approval`, { decision: 'approve' })).status, 200);
    assert.equal((await f(boss, 'POST', `/bills/${big._id}/approval`, { decision: 'approve' })).status, 404);
    // TDS withheld from the vendor while paying
    assert.equal((await f(clerk, 'POST', `/bills/${big._id}/payments`, { date: '2026-05-10', amount: '10000', tds: '1000', tdsSection: '194J' })).status, 201);

    // Debit note: reduces what is owed, never more than what is owed
    assert.equal((await f(clerk, 'POST', `/bills/${small._id}/debit-note`, { date: '2026-05-15', amount: '600' })).status, 400);
    const note = await f(clerk, 'POST', `/bills/${small._id}/debit-note`, { date: '2026-05-15', amount: '300', tax: '0' });
    assert.equal(note.status, 201);
    assert.equal(note.data.data.total, -300);
    const owed = (await f(clerk, 'GET', `/ageing?kind=vendor&branch=${branch._id}&asOf=2026-05-31`)).data.data;
    assert.equal(owed.totals[0].total, 1000, 'Small bill 1000 - 500 paid - 300 debit note = 200, and 800 is left on the big bill');
    assert.equal((await f(boss, 'POST', `/bills/${note.data.data._id}/cancel`)).status, 400);

    // TDS register and deposits
    const t1 = (await f(clerk, 'GET', `/tds?branch=${branch._id}&from=2026-04-01&to=2026-06-30`)).data.data;
    assert.deepEqual([t1.sections.withheld.length, t1.sections.withheld[0].section, t1.summary.withheld, t1.summary.stillToDeposit], [1, '194J', 1000, 1000]);
    assert.equal((await f(clerk, 'POST', '/tds/deposits', { branch: branch._id, date: '2026-06-07', amount: '1000' })).status, 403);
    const deposit = await f(boss, 'POST', '/tds/deposits', { branch: branch._id, date: '2026-06-07', amount: '1000', section: '194J', challan: 'C-123', bsr: '0510308', period: '2026-05' });
    assert.equal(deposit.status, 201);
    const t2 = (await f(clerk, 'GET', `/tds?branch=${branch._id}&from=2026-04-01&to=2026-06-30`)).data.data;
    assert.deepEqual([t2.summary.deposited, t2.summary.stillToDeposit], [1000, 0]);
    assert.match((await f(clerk, 'GET', `/tds?branch=${branch._id}&from=2026-04-01&to=2026-06-30&section=withheld`)).data, /Big Vendor/);
    assert.equal((await books()).trial.some((r) => r.account === 'TDS payable'), false, 'what was withheld has been deposited, so nothing is left payable');

    // Fixed assets: depreciation posts to the books and book value falls
    assert.equal((await f(clerk, 'POST', '/assets', { branch: branch._id, tag: 'LP-1', name: 'Laptop', purchaseDate: '2026-04-10', cost: '120000', salvage: '12000', lifeYears: 3, costBooked: 'opening' })).status, 201);
    assert.equal((await f(clerk, 'POST', '/assets', { branch: branch._id, tag: 'LP-1', name: 'Dup', purchaseDate: '2026-04-10', cost: '1000', lifeYears: 3 })).status >= 400, true);
    assert.equal((await f(clerk, 'POST', '/assets', { branch: branch._id, tag: 'BAD', name: 'Bad', purchaseDate: '2026-04-10', cost: '1000', salvage: '2000', lifeYears: 3 })).status, 400);
    const asset = (await f(clerk, 'GET', '/assets')).data.data.find((a) => a.tag === 'LP-1');
    const plan = (await f(clerk, 'GET', `/assets/${asset._id}/schedule`)).data.data.rows;
    assert.deepEqual([plan.length, plan[0].depreciation, plan.at(-1).bookValue], [36, 3000, 12000]);
    let sheet = await books('2026-06-30');
    assert.equal(account(sheet.trial, 'Depreciation').debit, 9000, 'April, May and June');
    assert.equal(account(sheet.trial, 'Accumulated depreciation').credit, 9000);
    assert.equal(sheet.balanceSheet.totalAssets, sheet.balanceSheet.totalLiabilitiesAndEquity, 'the books still balance');
    // Disposal: sold for 100000 after 12 months of depreciation
    assert.equal((await f(clerk, 'POST', `/assets/${asset._id}/dispose`, { date: '2027-03-31', proceeds: '100000' })).status, 403);
    assert.equal((await f(boss, 'POST', `/assets/${asset._id}/dispose`, { date: '2027-03-31', proceeds: '100000' })).status, 200);
    sheet = await books('2027-03-31');
    assert.equal(sheet.balanceSheet.totalAssets, sheet.balanceSheet.totalLiabilitiesAndEquity);
    assert.equal(account(sheet.profitAndLoss.income, 'Other income').amount, 16000, 'gain on sale: 100000 - book value 84000');
    assert.equal((await f(boss, 'PATCH', `/assets/${asset._id}`, { name: 'x' })).status, 400);

    // Projects
    const inv = (await f(clerk, 'POST', '/documents', { kind: 'invoice', branch: branch._id, customer: customer._id, date: '2026-05-20', project: 'Alpha', lines: [{ description: 'Work', qty: 1, rate: '8000', taxRate: 0 }] })).data.data;
    await f(boss, 'POST', `/documents/${inv._id}/issue`);
    const pr = (await f(clerk, 'GET', `/projects?branch=${branch._id}&from=2026-04-01&to=2026-06-30`)).data.data.rows.find((r) => r.project === 'Alpha');
    assert.deepEqual([pr.income, pr.cost, pr.profit], [8000, 10000 + 1000 - 300, 8000 - 10700]);

    // Year-end: not while a draft is open; then the books close
    await f(clerk, 'POST', '/documents', { kind: 'invoice', branch: branch._id, customer: customer._id, date: '2026-06-01', lines: [{ description: 'Draft', qty: 1, rate: '1' }] });
    assert.equal((await f(clerk, 'POST', '/year-end', { branch: branch._id, through: '2027-03-31' })).status, 403);
    assert.equal((await f(boss, 'POST', '/year-end', { branch: branch._id, through: '2999-03-31' })).status, 400);
    const check = (await f(boss, 'POST', '/year-end', { branch: branch._id, through: '2026-06-30' })).data.data;
    assert.equal(check.closed, false);
    assert.match(check.problems[0], /draft/);
    assert.equal((await f(boss, 'POST', '/year-end', { branch: branch._id, through: '2026-06-30', apply: true })).status, 400);
    const closed = await f(boss, 'POST', '/year-end', { branch: branch._id, through: '2026-06-30', apply: true, force: true });
    assert.equal(closed.data.data.closed, true);
    assert.equal((await f(clerk, 'POST', '/bills', { branch: branch._id, vendor: vendor._id, billNo: 'LATE', date: '2026-06-15', amount: '10' })).status, 400, 'a closed period takes nothing new');

    // Bank rules set the note on import
    assert.equal((await f(clerk, 'POST', '/bank-rules', { branch: branch._id, contains: 'SMS CHG', note: 'Bank charges' })).status, 201);
    const imp = await f(clerk, 'POST', '/bank/import', { branch: branch._id, rows: [{ date: '2026-07-02', description: 'SMS CHG QTR', amount: '-5' }, { date: '2026-07-03', description: 'Random', amount: '-9' }] });
    assert.equal(imp.data.data.added, 2);
    const lines = (await f(clerk, 'GET', `/bank?branch=${branch._id}`)).data.data;
    assert.equal(JSON.stringify(lines).includes('Bank charges'), true);
});

test('Finance F7: exchange gain shows only when the branch switches it on', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.43' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'AE', name: 'Acct Three', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [0, 6] } })).data.data;
    const f = (method, url, body) => api(method, `/api/admin/fin${url}`, { token: admin, body });
    await f('PUT', `/company/${branch._id}`, { legalName: 'Acct Three Ltd', prefix: 'AE' });
    await f('POST', '/rates', { from: 'USD', to: 'INR', date: '2026-04-01', rate: 80 });
    await f('POST', '/rates', { from: 'USD', to: 'INR', date: '2026-05-01', rate: 82 });
    const customer = (await f('POST', '/parties', { kind: 'customer', name: 'US Client', country: 'US' })).data.data;
    const inv = (await f('POST', '/documents', { kind: 'invoice', branch: branch._id, customer: customer._id, currency: 'USD', date: '2026-04-05', lines: [{ description: 'Work', qty: 1, rate: '100' }] })).data.data;
    await f('POST', `/documents/${inv._id}/issue`);
    assert.equal((await f('POST', `/documents/${inv._id}/payments`, { date: '2026-05-05', amount: '100' })).status, 201);
    const sheet = async () => (await f('GET', `/books?branch=${branch._id}&from=2026-04-01&to=2026-06-30`)).data.data;
    let books = await sheet();
    assert.equal(books.trial.some((r) => r.account === 'Exchange gain or loss'), false);
    assert.equal(books.trial.find((r) => r.account === 'Bank').debit, 8000, 'off: money is worth the rate of the invoice');
    assert.equal((await f('PUT', `/company/${branch._id}`, { fxGainLoss: true })).status, 200);
    books = await sheet();
    assert.equal(books.trial.find((r) => r.account === 'Bank').debit, 8200);
    assert.equal(books.trial.find((r) => r.account === 'Exchange gain or loss').credit, 200);
    assert.equal(books.balanceSheet.totalAssets, books.balanceSheet.totalLiabilitiesAndEquity);
});

test('Connections: claims with salary, leaver checks, contract on invoice, asset holder, target invoiced', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.95' })).data.token;
    const admin = await signIn(ADMIN);
    const call = (method, url, body, token = admin) => api(method, url, { token, body });
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);
    const branch = (await call('POST', '/api/admin/core/branches', { code: 'CN', name: 'Link Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [] })).data.data;
    const account = { name: 'Link Person', email: 'link@test.local', password: 'CrmPassword123', role: 'employee', branch: branch._id };
    const userId = (await call('POST', '/api/admin/users', account)).data.data._id;
    const person = (await call('POST', '/api/admin/hr/employees', { name: 'Link Person', branch: branch._id, user: userId, joinedOn: '2026-01-01' })).data.data;
    const staff = await signIn(account);
    await call('PUT', `/api/admin/pay/structures/${person._id}`, { components: [{ name: 'Basic', type: 'earning', amount: 30000 }] });
    await call('PUT', `/api/admin/pay/settings/${branch._id}`, { incomeTax: { slabs: [{ upTo: 0, percent: 0 }], standardDeduction: 0, rebateUpTo: 0, cessPercent: 0 } });
    const books = async () => {
        const b = (await call('GET', `/api/admin/fin/books?branch=${branch._id}&from=2026-01-01&to=2099-12-31`)).data.data;
        const sum = (key) => Math.round(b.trial.reduce((t, r) => t + r[key], 0) * 100) / 100;
        assert.equal(sum('debit'), sum('credit'));
        return b;
    };
    const net = (b, name) => { const r = b.trial.find((x) => x.account === name); return r ? Math.round((r.debit - r.credit) * 100) / 100 : 0; };

    // A claim is paid with the salary: on the run and payslip, hand payment refused meanwhile, paid when the run is.
    const claim = (await call('POST', '/api/admin/fin/claims', { date: today, category: 'Travel', description: 'Taxi', amount: 700 }, staff)).data.data;
    assert.equal((await call('PATCH', `/api/admin/fin/claims/${claim._id}`, { status: 'approved' })).status, 200);
    const runId = (await call('POST', '/api/admin/pay/runs', { branch: branch._id, month })).data.data._id;
    const item = (await call('GET', `/api/admin/pay/runs/${runId}`)).data.data.items[0];
    assert.deepEqual([item.gross, item.reimbursed, item.net], [30000, 700, 30700]);
    assert.equal((await call('POST', `/api/admin/pay/runs/${runId}/approve`)).status, 200);
    assert.equal((await call('POST', `/api/admin/fin/claims/${claim._id}/pay`, { date: today })).status, 400);
    assert.equal((await call('POST', `/api/admin/pay/runs/${runId}/paid`, { date: today })).status, 200);
    assert.equal((await call('GET', '/api/admin/fin/claims/mine', undefined, staff)).data.data[0].status, 'paid');
    assert.equal((await call('GET', '/api/admin/pay/mine', undefined, staff)).data.data[0].reimbursements[0].amount, 700);
    let b = await books();
    assert.equal(net(b, 'Employee claims payable'), 0);
    assert.equal(net(b, 'Salaries payable'), 0);
    assert.equal(net(b, 'Bank'), -30700);

    // A leaver: loans owed must be recovered in the settlement, then the loan clears and the settlement posts.
    assert.equal((await call('POST', '/api/admin/pay/loans', { employee: person._id, date: today, amount: 15000, instalment: 1000, startMonth: '2099-01' })).status, 201);
    const open = (await call('POST', '/api/admin/hr/exits', { employee: person._id, resignedOn: today, lastDay: today })).status;
    assert.equal(open, 201);
    const [exit] = (await call('GET', '/api/admin/hr/exits')).data.data.filter((x) => x.employee?._id === person._id);
    const clear = exit.clearance.map((c) => ({ ...c, done: true }));
    const pending = (await call('POST', '/api/admin/fin/claims', { date: today, category: 'Food', description: 'Lunch', amount: 100 }, staff)).data.data;
    assert.match((await call('PATCH', `/api/admin/hr/exits/${exit._id}`, { clearance: clear, close: true })).data.error, /claims/);
    assert.equal((await call('PATCH', `/api/admin/fin/claims/${pending._id}`, { status: 'rejected' })).status, 200);
    assert.match((await call('PATCH', `/api/admin/hr/exits/${exit._id}`, { clearance: clear, settlement: [{ name: 'Notice pay', amount: 20000 }], close: true })).data.error, /owes 15000/);
    assert.equal((await call('PATCH', `/api/admin/hr/exits/${exit._id}`, { clearance: clear, settlement: [{ name: 'Notice pay', amount: 20000 }, { name: 'Loan recovery', amount: -15000 }], close: true })).status, 200);
    assert.equal((await call('PATCH', `/api/admin/hr/exits/${exit._id}`, { paidOn: today })).status, 200);
    assert.equal((await call('GET', '/api/admin/pay/loans')).data.data.find((l) => l.employee?._id === person._id || l.employee === person._id)?.balance ?? 0, 0);
    b = await books();
    assert.equal(net(b, 'Employee loans'), 0);
    assert.equal(net(b, 'Salaries payable'), 0);
    assert.equal(net(b, 'Bank'), -30700 - 15000 - 5000, 'salary and claim, the loan given, and the settlement paid');
    assert.equal(net(b, 'Salaries'), 30000 + 20000);

    // Contract on an invoice, shown as invoiced; the salesperson's target counts invoices.
    const lead = (await call('POST', '/api/admin/crm/leads', { companyName: 'Linked Co' })).data.data;
    assert.equal((await call('PATCH', `/api/admin/crm/leads/${lead._id}`, { currentStatus: 'Project Won' })).data.data.stage, 'Won');
    const contract = (await call('POST', `/api/admin/crm/leads/${lead._id}/contracts`, { title: 'Retainer', startDate: '2026-01-01', endDate: '2099-01-01', value: 5000, currency: 'INR' })).data.data;
    const customer = (await call('POST', `/api/admin/fin/parties/from-lead/${lead._id}`)).data.data;
    const stranger = (await call('POST', '/api/admin/fin/parties', { kind: 'customer', name: 'Stranger', country: 'IN', state: 'Karnataka' })).data.data;
    assert.equal((await call('GET', `/api/admin/fin/contracts?customer=${customer._id}`)).data.data.length, 1);
    assert.equal((await call('GET', `/api/admin/fin/contracts?customer=${stranger._id}`)).data.data.length, 0);
    await call('PUT', `/api/admin/fin/company/${branch._id}`, { legalName: 'Link Ltd', state: 'Karnataka', prefix: 'LK' });
    const doc = { kind: 'invoice', branch: branch._id, date: today, dueDate: today, lines: [{ description: 'Retainer', qty: 1, rate: '1000', taxRate: 0 }] };
    assert.equal((await call('POST', '/api/admin/fin/documents', { ...doc, customer: stranger._id, contract: contract._id })).status, 400);
    const invoice = (await call('POST', '/api/admin/fin/documents', { ...doc, customer: customer._id, contract: contract._id })).data.data;
    const issued = await call('POST', `/api/admin/fin/documents/${invoice._id}/issue`);
    assert.equal(issued.status, 200, JSON.stringify(issued.data));
    assert.equal((await call('GET', '/api/admin/crm/contracts')).data.data.find((c) => c._id === contract._id).invoiced, 1000);
    const me = (await call('GET', '/api/auth/me')).data;
    const adminId = (me.user || me.data)._id || (me.user || me.data).id;
    await call('PATCH', `/api/admin/crm/leads/${lead._id}`, { owner: adminId });
    assert.equal((await call('POST', '/api/admin/crm/targets', { user: adminId, month, currency: 'INR', amount: 5000 })).status, 201);
    assert.equal((await call('GET', `/api/admin/crm/targets?month=${month}`)).data.data.find((t) => t.amount === 5000)?.invoiced, 1000);

    // Equipment: the HR record with the same tag shows who holds a fixed asset, and blocks disposal until returned.
    const hrAsset = (await call('POST', '/api/admin/hr/assets', { branch: branch._id, tag: 'EQ-1', name: 'Laptop' })).data.data;
    assert.equal((await call('POST', `/api/admin/hr/assets/${hrAsset._id}/move`, { employee: person._id })).status, 200);
    const fixed = (await call('POST', '/api/admin/fin/assets', { branch: branch._id, tag: 'EQ-1', name: 'Laptop', purchaseDate: '2026-01-01', cost: '50000', lifeYears: 3 })).data.data;
    assert.equal((await call('GET', '/api/admin/fin/assets')).data.data.find((a) => a._id === fixed._id).heldBy, 'Link Person');
    assert.match((await call('POST', `/api/admin/fin/assets/${fixed._id}/dispose`, { date: today, proceeds: '0' })).data.error, /issued/);
    await call('POST', `/api/admin/hr/assets/${hrAsset._id}/move`, { action: 'return' });
    assert.equal((await call('POST', `/api/admin/fin/assets/${fixed._id}/dispose`, { date: today, proceeds: '0' })).status, 200);

    // Hours on a project show beside its income and cost.
    assert.equal((await call('GET', `/api/admin/fin/projects?branch=${branch._id}&from=2026-01-01&to=2099-12-31`)).status, 200);
});

test('Finance settings: a branch keeps its own categories, payment methods and TDS sections', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.96' })).data.token;
    const admin = await signIn(ADMIN);
    const call = (method, url, body, token = admin) => api(method, url, { token, body });
    const branch = (await call('POST', '/api/admin/core/branches', { code: 'DY', name: 'Dyn Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [] })).data.data;
    const account = { name: 'Dyn Person', email: 'dyn@test.local', password: 'CrmPassword123', role: 'employee', branch: branch._id };
    const userId = (await call('POST', '/api/admin/users', account)).data.data._id;
    await call('POST', '/api/admin/hr/employees', { name: 'Dyn Person', branch: branch._id, user: userId, joinedOn: '2026-01-01' });
    const staff = await signIn(account);
    const saved = await call('PUT', `/api/admin/fin/company/${branch._id}`, { legalName: 'Dyn Ltd', prefix: 'DY', expenseCategories: [{ name: 'Fuel' }, { name: 'Courier' }], paymentMethods: [{ name: 'NEFT' }], tdsSections: [{ code: '194J', label: 'Professional fees', rate: 10, threshold: 30000 }] });
    assert.equal(saved.status, 200, JSON.stringify(saved.data));
    const company = (await call('GET', '/api/admin/fin/meta')).data.data.companies.find((c) => String(c.branch) === String(branch._id));
    assert.deepEqual(company.expenseCategories.map((c) => c.name), ['Fuel', 'Courier']);
    assert.deepEqual([company.tdsSections[0].code, company.tdsSections[0].rate], ['194J', 10]);
    assert.deepEqual((await call('GET', '/api/admin/fin/claims/mine', undefined, staff)).data.categories, ['Fuel', 'Courier']);
    assert.equal((await call('PUT', `/api/admin/fin/company/${branch._id}`, { tdsSections: [{ code: '', rate: 500 }] })).status, 400);
    assert.equal((await call('PUT', `/api/admin/fin/company/${branch._id}`, { legalName: 'Dyn Ltd' }, staff)).status, 403);
});

test('Logo: staff upload one picture, the public site and admin use it, bad files are refused', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.97' })).data.token;
    const admin = await signIn(ADMIN);
    const worker = { name: 'Logo Worker', email: 'logo.worker@test.local', password: 'CrmPassword123', role: 'employee' };
    await api('POST', '/api/admin/users', { token: admin, body: worker });
    const staff = await signIn(worker);
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    assert.equal((await api('GET', '/api/site/logo')).status, 404);
    assert.equal((await api('PUT', '/api/admin/site/logo', { token: staff, body: { image: png } })).status, 403);
    assert.equal((await api('PUT', '/api/admin/site/logo', { token: admin, body: { image: 'data:image/svg+xml;base64,PHN2Zz4=' } })).status, 400);
    assert.equal((await api('PUT', '/api/admin/site/logo', { token: admin, body: { image: 'data:image/png;base64,AAAA' } })).status, 400, 'bytes must really be a PNG');
    assert.equal((await api('PUT', '/api/admin/site/logo', { token: admin, body: { image: `data:image/png;base64,iVBORw0KGgo${'A'.repeat(150000)}` } })).status, 400);
    const saved = await api('PUT', '/api/admin/site/logo', { token: admin, body: { image: png } });
    assert.equal(saved.status, 200);
    assert.ok(saved.data.data.logoVersion);
    const site = (await api('GET', '/api/site')).data.data;
    assert.ok(site.logoVersion);
    assert.equal(JSON.stringify(site).includes('iVBOR'), false, 'the picture is not sent with the text');
    const res = await fetch(`${BASE}/api/site/logo`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/png');
    assert.equal((await res.arrayBuffer()).byteLength, Buffer.from(png.split(',')[1], 'base64').length);
    assert.equal((await api('DELETE', '/api/admin/site/logo', { token: admin })).status, 200);
    assert.equal((await api('GET', '/api/site/logo')).status, 404);
    assert.equal((await api('GET', '/api/site')).data.data.logoVersion, undefined);
});

test('Favicon: same rules as the logo, kept apart from it', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.98' })).data.token;
    const admin = await signIn(ADMIN);
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    assert.equal((await api('GET', '/api/site/favicon')).status, 404);
    assert.equal((await api('PUT', '/api/admin/site/favicon', { token: admin, body: { image: 'data:image/png;base64,AAAA' } })).status, 400);
    const saved = await api('PUT', '/api/admin/site/favicon', { token: admin, body: { image: png } });
    assert.equal(saved.status, 200);
    const site = (await api('GET', '/api/site')).data.data;
    assert.ok(site.faviconVersion);
    assert.equal(site.logoVersion, undefined, 'the logo was not touched');
    assert.equal(JSON.stringify(site).includes('iVBOR'), false);
    const res = await fetch(`${BASE}/api/site/favicon`);
    assert.equal(res.headers.get('content-type'), 'image/png');
    assert.equal((await api('GET', '/api/site/logo')).status, 404);
    assert.equal((await api('DELETE', '/api/admin/site/favicon', { token: admin })).status, 200);
    assert.equal((await api('GET', '/api/site/favicon')).status, 404);
});

test('Permissions: nobody signed out gets in, roles stay inside their module, tax proofs need the private-records right', async () => {
    const signIn = async (body) => (await api('POST', '/api/auth/login', { body, ip: '203.0.113.99' })).data.token;
    const admin = await signIn(ADMIN);
    const branch = (await api('POST', '/api/admin/core/branches', { token: admin, body: { code: 'PM', name: 'Perm Town', country: 'IN', currency: 'INR', timezone: 'Asia/Kolkata', weekend: [] } })).data.data;
    const people = {};
    for (const role of ['hr', 'recruiter', 'department_manager', 'sales', 'employee', 'finance_manager', 'accountant', 'viewer']) {
        const user = { name: `P ${role}`, email: `perm.${role}@test.local`, password: 'CrmPassword123', role, branch: branch._id };
        const made = (await api('POST', '/api/admin/users', { token: admin, body: user })).data.data;
        const employee = (await api('POST', '/api/admin/hr/employees', { token: admin, body: { name: `P ${role}`, branch: branch._id, user: made._id, joinedOn: '2026-01-01' } })).data.data;
        people[role] = { token: await signIn(user), userId: made._id, employee };
    }
    // Every admin address refuses a visitor who has not signed in.
    const routers = ['crm', 'core', 'hr', 'fin', 'pay'].map((name) => [`/api/admin/${name}`, require(`../src/routes/${name}Routes`)]).concat([['/api/admin', require('../src/routes/adminRoutes')]]);
    let checked = 0;
    for (const [prefix, router] of routers) {
        for (const layer of router.stack.filter((l) => l.route)) {
            for (const method of Object.keys(layer.route.methods)) {
                const url = prefix + layer.route.path.replace(/:\w+/g, '000000000000000000000000');
                const res = await api(method.toUpperCase(), url, { body: method === 'get' || method === 'delete' ? undefined : {} });
                assert.equal(res.status, 401, `${method.toUpperCase()} ${url} answered ${res.status} to a visitor`);
                checked += 1;
            }
        }
    }
    assert.ok(checked > 250);

    // A role without a module cannot read or change its records.
    const getting = async (who, url) => (await api('GET', url, { token: people[who].token })).status;
    for (const [who, url] of [['sales', '/api/admin/hr/employees'], ['sales', '/api/admin/pay/runs'], ['sales', '/api/admin/fin/meta'], ['employee', '/api/admin/crm/leads'], ['employee', '/api/admin/hr/register'],
        ['employee', '/api/admin/fin/documents'], ['employee', '/api/admin/pay/runs'], ['viewer', '/api/admin/fin/bills'], ['viewer', '/api/admin/pay/loans'], ['recruiter', '/api/admin/fin/documents'],
        ['recruiter', '/api/admin/pay/runs'], ['accountant', '/api/admin/hr/employees'], ['accountant', '/api/admin/crm/leads'], ['finance_manager', '/api/admin/hr/register'], ['department_manager', '/api/admin/pay/runs']]) {
        assert.equal(await getting(who, url), 403, `${who} should not open ${url}`);
    }
    // Reading is not writing: a view-only grant cannot change anything.
    assert.equal((await api('POST', '/api/admin/crm/leads', { token: people.viewer.token, body: { companyName: 'Nope' } })).status, 403);
    assert.equal((await api('POST', '/api/admin/pay/loans', { token: people.accountant.token, body: {} })).status, 403);
    assert.equal((await api('POST', '/api/admin/fin/documents', { token: people.viewer.token, body: {} })).status, 403);
    assert.equal((await api('POST', '/api/admin/pay/runs/000000000000000000000000/approve', { token: people.hr.token })).status, 403);
    assert.equal((await api('GET', '/api/admin/users', { token: admin })).status, 200);
    assert.equal((await api('GET', '/api/admin/users', { token: people.hr.token })).status, 403);

    // Tax declarations: HR (private-records right) decides them; a manager of the person, the recruiter and the administrator do not even see them.
    const worker = people.employee;
    const saved = await api('PUT', '/api/admin/hr/declarations', { token: worker.token, body: { year: 2026, items: [{ section: '80C', description: 'PPF', amount: 150000 }] } });
    assert.equal(saved.status, 200);
    const declaration = saved.data.data;
    assert.equal((await api('POST', `/api/admin/hr/declarations/${declaration._id}/submit`, { token: worker.token })).status, 200);
    await api('PATCH', `/api/admin/users/${worker.userId}`, { token: admin, body: { reportsTo: people.department_manager.userId } });
    assert.equal(JSON.stringify((await api('GET', '/api/admin/hr/employees', { token: people.department_manager.token })).data).includes('P employee'), true, 'the manager does have this person on their team');
    const waiting = async (who) => (await api('GET', '/api/admin/hr/declarations?year=2026', { token: people[who].token })).data.data.waiting.filter((w) => w._id === declaration._id).length;
    assert.equal(await waiting('hr'), 1);
    assert.equal(await waiting('department_manager'), 0, 'a manager sees their team for leave and attendance, not for tax proofs');
    assert.equal(await waiting('recruiter'), 0);
    assert.equal((await api('PATCH', `/api/admin/hr/declarations/${declaration._id}`, { token: people.department_manager.token, body: { status: 'verified' } })).status, 403);
    assert.equal((await api('GET', `/api/admin/hr/declarations/${declaration._id}/items/${declaration.items?.[0]?._id}/proof`, { token: people.recruiter.token })).status, 404);
    assert.equal((await api('PATCH', `/api/admin/hr/declarations/${declaration._id}`, { token: people.hr.token, body: { status: 'verified' } })).status, 200);
});

test('CV analyzer: one résumé, a whole job, ranked by score, advice only', async () => {
    const admin = ctx.admin;
    const reader = await api('POST', '/api/admin/users', { token: admin, body: { name: 'Only Reads', email: 'reads-cv@test.local', password: 'Password12345', role: 'viewer' } });
    assert.equal(reader.status, 201);
    const viewer = (await api('POST', '/api/auth/login', { body: { email: 'reads-cv@test.local', password: 'Password12345' } })).data.token;
    const status = await api('GET', '/api/admin/applications/ai-status', { token: admin });
    assert.equal(status.data.data.ready, true);

    const job = (await api('POST', '/api/admin/jobs', { token: admin, body: { board: 'hr', title: 'Payroll Lead', location: 'Kuwait', experience: '3+ years', status: 'published', requirements: ['Payroll processing', 'Kuwait labour law'], description: 'Run monthly payroll.' } })).data.data;
    const cvText = (extra) => `Asha K Rao. Email asha.secret@example.com Phone +91 98765 43210. Date of birth: 12 April 1998. Gender: Female. Payroll specialist with experience running monthly payroll for several hundred staff, statutory returns, reconciliations, vendor payments and audits across India and the Gulf. ${extra}`;
    const apply = async (name, extra) => {
        const form = new FormData();
        Object.entries({ ...applicant, firstName: name, email: `${name.toLowerCase()}@example.com`, jobId: job._id }).forEach(([k, v]) => form.append(k, v));
        form.append('resume', new Blob([await pdfBuffer(cvText(extra))], { type: 'application/pdf' }), 'cv.pdf');
        form.append('degreeCertificate', new Blob(['%PDF-1.4 degree'], { type: 'application/pdf' }), 'degree.pdf');
        assert.equal((await api('POST', '/api/applications', { form })).status, 201);
        return (await api('GET', `/api/admin/applications?q=${name.toLowerCase()}@example.com`, { token: admin })).data.data[0];
    };
    const low = await apply('Lowa', 'SCORE=35');
    const high = await apply('Higha', 'SCORE=88');
    const mid = await apply('Midda', 'SCORE=61');
    const bad = await apply('Badda', 'GARBAGE');
    const scan = (await (async () => {
        const form = new FormData();
        Object.entries({ ...applicant, firstName: 'Scana', email: 'scana@example.com', jobId: job._id }).forEach(([k, v]) => form.append(k, v));
        form.append('resume', new Blob([await pdfBuffer('x')], { type: 'application/pdf' }), 'cv.pdf');
        form.append('degreeCertificate', new Blob(['%PDF-1.4 degree'], { type: 'application/pdf' }), 'degree.pdf');
        await api('POST', '/api/applications', { form });
        return (await api('GET', '/api/admin/applications?q=scana@example.com', { token: admin })).data.data[0];
    })());

    // Single analysis: the score is stored, nothing else about the candidate moves.
    const one = await api('POST', `/api/admin/applications/${high._id}/analyze`, { token: admin });
    assert.equal(one.status, 200, JSON.stringify(one.data));
    assert.equal(one.data.data.analysis.score, 88);
    assert.equal(one.data.data.analysis.verdict, 'strong');
    assert.equal(one.data.data.status, 'pending', 'a score never moves the candidate');
    const sent = aiCalls.at(-1);
    assert.equal(sent.auth, 'Bearer sk-test-not-real');
    const asked = JSON.stringify(sent.body);
    for (const leak of ['asha.secret', '98765', '12 April', 'Female', 'Higha']) assert.equal(asked.includes(leak), false, `${leak} must not leave the server`);
    assert.equal((await api('POST', `/api/admin/applications/${high._id}/analyze`, { token: admin })).status, 409, 'already has a current score');
    assert.equal((await api('POST', `/api/admin/applications/${high._id}/analyze`, { token: admin, body: { force: true } })).status, 200);

    // A reader without write rights, and a candidate with no readable text.
    assert.equal((await api('POST', `/api/admin/applications/${low._id}/analyze`, { token: viewer })).status, 403);
    assert.equal((await api('POST', `/api/admin/applications/${low._id}/analyze`)).status, 401);
    const empty = await api('POST', `/api/admin/applications/${scan._id}/analyze`, { token: admin });
    assert.equal(empty.status, 422);
    assert.equal(empty.data.code, 'no_text');

    // A whole job. The limit is 3 per run for this test, the scan is not retried, the garbled answer is stored as failed.
    const before = (await api('GET', `/api/admin/jobs/${job._id}/analyze`, { token: admin })).data.data;
    assert.equal(before.pending, 3, 'low, mid and bad still need a score; the scan cannot be read; high is done');
    const run = await api('POST', `/api/admin/jobs/${job._id}/analyze`, { token: admin });
    assert.equal(run.status, 202);
    assert.equal(run.data.data.total, 3);
    let state;
    for (let i = 0; i < 50; i += 1) {
        state = (await api('GET', `/api/admin/jobs/${job._id}/analyze`, { token: admin })).data.data;
        if (!state.run?.running) break;
        await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(state.run.done, 3);
    assert.equal(state.run.failed, 1);
    assert.equal(state.pending, 1, 'only the garbled one may be tried again');
    assert.equal((await api('POST', `/api/admin/jobs/${job._id}/analyze`, { token: viewer })).status, 403);

    // Ranking and filters.
    const ranked = (await api('GET', `/api/admin/applications?job=${job._id}&sort=score`, { token: admin })).data.data;
    assert.deepEqual(ranked.slice(0, 3).map((a) => a.analysis.score), [88, 61, 35]);
    assert.equal(ranked[0].analysis.questions, undefined, 'the list stays light');
    const min = (await api('GET', `/api/admin/applications?job=${job._id}&minScore=60`, { token: admin })).data.data;
    assert.deepEqual(min.map((a) => a.analysis.score).sort(), [61, 88]);
    assert.equal((await api('GET', `/api/admin/applications?job=${job._id}&analyzed=no`, { token: admin })).data.total, 2);
    assert.equal(mid.status, 'pending');

    // Changing the job's wording makes the old scores out of date.
    const detail = async () => (await api('GET', `/api/admin/applications/${high._id}`, { token: admin })).data.data;
    assert.equal((await detail()).analysis.stale, false);
    assert.equal((await detail()).analysis.questions.length, 1);
    await api('PUT', `/api/admin/jobs/${job._id}`, { token: admin, body: { requirements: ['Payroll processing', 'Kuwait labour law', 'Arabic'] } });
    assert.equal((await detail()).analysis.stale, true);
    const again = (await api('GET', `/api/admin/jobs/${job._id}/analyze`, { token: admin })).data.data;
    assert.equal(again.pending, 4, 'every score is stale, plus the garbled one');

    // The service being busy is told plainly and stored.
    const busy = await apply('Busyy', 'RATELIMITED');
    const slow = await api('POST', `/api/admin/applications/${busy._id}/analyze`, { token: admin });
    assert.equal(slow.status, 502);
    assert.equal(slow.data.code, 'busy');

    const logs = (await api('GET', '/api/admin/core/audit?entity=candidate', { token: admin })).data;
    assert.ok(JSON.stringify(logs).includes('analyze'));
});

test('CV analyzer: off without a key or without the notice switch', () => {
    const cv = require('../src/services/cvAnalyzer');
    const keep = { k: process.env.OPENAI_API_KEY, c: process.env.CV_ANALYZER_CONSENT_OK };
    delete process.env.OPENAI_API_KEY;
    assert.equal(cv.status().reason, 'key');
    process.env.OPENAI_API_KEY = 'sk-x';
    process.env.CV_ANALYZER_CONSENT_OK = '';
    assert.equal(cv.status().reason, 'consent');
    process.env.CV_ANALYZER_CONSENT_OK = 'true';
    assert.equal(cv.status().ready, true);
    Object.assign(process.env, { OPENAI_API_KEY: keep.k ?? '', CV_ANALYZER_CONSENT_OK: keep.c ?? '' });
    const redacted = cv.redact('Mia Rose\nGender: F\nmia@x.io +44 7700 900123 https://linkedin.com/in/mia\nBuilt payroll.', { firstName: 'Mia', lastName: 'Rose' });
    assert.equal(/Mia|Gender|mia@|7700|linkedin/i.test(redacted), false);
    assert.match(redacted, /Built payroll/);
});
