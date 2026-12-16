require('dotenv').config();
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { getSecret } = require('./middleware/auth');
const { ensureSuperAdmin } = require('./seed');
const { runRecurring } = require('./services/recurring');
const { runReminders } = require('./services/reminders');

getSecret();
fs.mkdirSync('uploads/resumes', { recursive: true });
fs.mkdirSync('uploads/documents', { recursive: true });
fs.mkdirSync('uploads/resources', { recursive: true });
fs.mkdirSync('uploads/hr', { recursive: true });
fs.mkdirSync('uploads/finance', { recursive: true });

const app = express();

connectDB()
    .then(ensureSuperAdmin)
    .then(() => {
        // Repeating invoices and reminders are checked at start-up and then every hour.
        const check = () => runRecurring().then(runReminders).catch((err) => console.error(`Scheduled checks: ${err.message}`));
        check();
        setInterval(check, 60 * 60 * 1000).unref();
    })
    .catch((err) => console.error('Admin seed failed:', err.message));

app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));
app.disable('x-powered-by');

const origins = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);
if (process.env.NODE_ENV === 'production' && origins.length === 0) {
    origins.push('https://kamglobalai.com', 'https://www.kamglobalai.com');
}
app.use(cors({ ...(origins.length ? { origin: origins } : {}), exposedHeaders: ['Content-Disposition'] }));
const jsonBody = express.json({ limit: '200kb' });
// The CRM spreadsheet import has its own larger parser (see crmRoutes).
const OWN_PARSER = ['/api/admin/crm/leads/import', '/api/admin/hr/employees/import', '/api/admin/fin/parties/import', '/api/admin/fin/opening-invoices', '/api/admin/applications/import'];
app.use((req, res, next) => (OWN_PARSER.includes(req.path) ? next() : jsonBody(req, res, next)));
app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});

// Resumes are private and only downloadable through the authenticated admin API.
// Published resources are public files.
app.use('/uploads/resources', express.static(require('path').resolve('uploads', 'resources')));

app.use('/api/contact', require('./routes/contactRoutes'));
app.use('/api/resources', require('./routes/resourceRoutes'));
app.use('/api', require('./routes/contentRoutes'));
app.use('/api/applications', require('./routes/applicationRoutes'));
app.use('/api/offers', require('./routes/offerRoutes'));
app.use('/api/waitlist', require('./routes/waitlistRoutes'));
app.use('/api/jobs', require('./routes/jobRoutes'));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin/crm', require('./routes/crmRoutes'));
app.use('/api/admin/core', require('./routes/coreRoutes'));
app.use('/api/admin/hr', require('./routes/hrRoutes'));
app.use('/api/admin/fin', require('./routes/finRoutes'));
app.use('/api/admin/pay', require('./routes/payRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.get('/', (req, res) => {
    res.send('KamGlobal AI API is running...');
});

app.get('/api/health', (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
        success: dbReady,
        message: dbReady ? 'Backend is healthy and reachable' : 'Database unavailable',
        database: dbReady ? 'connected' : 'disconnected',
    });
});

app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'Not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.too.large') {
        return res.status(413).json({ success: false, error: 'This is too large to upload. Split the file into smaller parts.' });
    }
    if (err?.name === 'MulterError' || /Only PDF|files are allowed/.test(err?.message)) {
        const message = err.code === 'LIMIT_FILE_SIZE'
            ? `Each file must be ${err.limit > 5 * 1024 * 1024 ? '8' : '5'} MB or smaller`
            : err.message;
        return res.status(400).json({ success: false, error: message });
    }
    if (err?.name === 'ValidationError' || err?.name === 'CastError') {
        return res.status(400).json({ success: false, error: 'Please check the form and try again.' });
    }
    console.error(err);
    res.status(500).json({ success: false, error: 'Something went wrong. Please try again.' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});
