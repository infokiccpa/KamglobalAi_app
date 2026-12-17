const mongoose = require('mongoose');
const Application = require('../models/Application');
const Job = require('../models/Job');
const cv = require('../services/cvAnalyzer');
const { audit } = require('../services/audit');

const fail = (res, http, error, extra) => res.status(http).json({ success: false, error, ...extra });

const guard = (res) => {
    const s = cv.status();
    if (s.ready) return false;
    fail(res, 409, s.message, { reason: s.reason });
    return true;
};

const oops = (res, err) => {
    if (err instanceof cv.AnalyzeError) return fail(res, err.http, err.message, { code: err.code });
    throw err;
};

// @route   GET /api/admin/applications/ai-status
const aiStatus = (_req, res) => res.json({ success: true, data: cv.status() });

// @route   POST /api/admin/applications/:id/analyze   { force }
const analyzeApplication = async (req, res) => {
    if (guard(res)) return;
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Application not found');
    const application = await Application.findById(req.params.id);
    if (!application) return fail(res, 404, 'Application not found');
    const job = application.job && await Job.findById(application.job);
    if (!job) return fail(res, 400, 'Add this candidate to a job first. The résumé is read against the job.');
    const had = application.analysis?.status === 'ok';
    if (had && !cv.isStale(application.analysis, job) && req.body?.force !== true) {
        return fail(res, 409, 'This résumé already has a current score. Use re-analyze to run it again.');
    }
    try {
        cv.spend(req.user._id, 1);
    } catch (err) {
        return oops(res, err);
    }
    const result = await cv.analyzeOne(application, job, req.user.name);
    await audit(req, 'analyze', 'candidate', { id: application._id, label: `${application.firstName} ${application.lastName}`.trim() });
    if (result.status === 'failed') return fail(res, result.failCode === 'no_text' || result.failCode === 'no_file' ? 422 : 502, result.error, { code: result.failCode, data: application });
    res.json({ success: true, data: application });
};

const findJob = async (id) => (mongoose.isValidObjectId(id) ? Job.findById(id) : null);

// @route   GET /api/admin/jobs/:id/analyze
const jobStatus = async (req, res) => {
    const job = await findJob(req.params.id);
    if (!job) return fail(res, 404, 'Job not found');
    const pending = (await cv.pendingFor(job)).length;
    const [withResume, scored] = await Promise.all([
        Application.countDocuments({ job: job._id, resumePath: { $exists: true, $ne: '' } }),
        Application.countDocuments({ job: job._id, 'analysis.status': 'ok' }),
    ]);
    const run = cv.runState(job._id);
    res.json({ success: true, data: { ai: cv.status(), pending, withResume, scored, run, max: cv.env().bulkMax } });
};

// @route   POST /api/admin/jobs/:id/analyze   { force }
const analyzeJob = async (req, res) => {
    if (guard(res)) return;
    const job = await findJob(req.params.id);
    if (!job) return fail(res, 404, 'Job not found');
    try {
        const run = await cv.startRun(job, req.user, { force: req.body?.force === true });
        await audit(req, 'analyze', 'candidates', { id: job._id, label: `${run.total} résumés for ${job.title}` });
        res.status(202).json({ success: true, data: run });
    } catch (err) {
        oops(res, err);
    }
};

module.exports = { aiStatus, analyzeApplication, jobStatus, analyzeJob };
