const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { email: 'admin@test.local', password: 'SuperSecret123' };

let mongo;
let server;
let workdir;
const ctx = {};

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
