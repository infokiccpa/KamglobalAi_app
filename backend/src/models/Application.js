const mongoose = require('mongoose');

const STATUSES = ['pending', 'reviewed', 'shortlisted', 'interview', 'offer', 'hired', 'rejected'];
const SOURCES = ['website', 'referral', 'walk_in', 'linkedin', 'naukri', 'agency', 'other'];
// Candidates typed in by staff may have far less on file than someone who filled the website form,
// wherever that form's link was found.
function fromWebsite() {
    return this.$locals?.publicForm || (this.source || 'website') === 'website';
}
const INTERVIEW_ROUNDS = ['screening', 'interview', 'final'];
const INTERVIEW_MODES = ['phone', 'video', 'in_person'];
const INTERVIEW_OUTCOMES = ['scheduled', 'completed', 'no_show', 'selected', 'not_selected', 'cancelled'];

const noteSchema = new mongoose.Schema(
    {
        text: { type: String, required: true, trim: true, maxlength: 2000 },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: String,
        at: { type: Date, default: Date.now },
    },
    { _id: true }
);

const applicationSchema = new mongoose.Schema({
    firstName: {
        type: String,
        required: [true, 'First name is required'],
        trim: true,
        maxlength: 60
    },
    middleName: {
        type: String,
        trim: true,
        maxlength: 60
    },
    lastName: {
        type: String,
        required: [fromWebsite, 'Last name is required'],
        trim: true,
        maxlength: 60
    },
    applicationRef: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        maxlength: 32
    },
    dateOfBirth: {
        type: Date
    },
    email: {
        type: String,
        required: [fromWebsite, 'Email is required'],
        trim: true,
        lowercase: true,
        match: [
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            'Please add a valid email'
        ]
    },
    phone: {
        type: String,
        required: [fromWebsite, 'Phone number is required'],
        trim: true,
        maxlength: 30
    },
    countryCode: {
        type: String,
        default: '+91',
        maxlength: 6
    },
    location: {
        type: String,
        trim: true,
        maxlength: 180
    },
    country: { type: String, trim: true, maxlength: 80 },
    state: { type: String, trim: true, maxlength: 80 },
    city: { type: String, trim: true, maxlength: 80 },
    fieldOfStudy: { type: String, trim: true, maxlength: 80 },
    specialization: { type: String, trim: true, maxlength: 120 },
    currentCompany: { type: String, trim: true, maxlength: 120 },
    qualification: {
        type: String,
        required: [fromWebsite, 'Qualification is required'],
        trim: true,
        maxlength: 120
    },
    experience: {
        type: String,
        required: [fromWebsite, 'Experience is required'],
        trim: true,
        maxlength: 60
    },
    position: {
        type: String,
        required: [true, 'Position is required'],
        trim: true,
        maxlength: 160
    },
    job: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job'
    },
    board: {
        type: String,
        enum: ['hr', 'careers'],
        default: 'careers'
    },
    gender: { type: String, trim: true, maxlength: 20 },
    candidateType: { type: String, trim: true, maxlength: 30 },
    expectedCtc: { type: String, trim: true, maxlength: 60 },
    noticePeriod: { type: String, trim: true, maxlength: 40 },
    linkedinUrl: {
        type: String,
        trim: true,
        maxlength: 300
    },
    githubUrl: { type: String, trim: true, maxlength: 300 },
    portfolioUrl: { type: String, trim: true, maxlength: 300 },
    message: {
        type: String,
        maxlength: 5000
    },
    resumePath: {
        type: String,
        required: [fromWebsite, 'Resume is required']
    },
    resumeName: String,
    degreePath: String,
    degreeName: String,
    mastersPath: String,
    mastersName: String,
    engineeringPath: String,
    engineeringName: String,
    salarySlipPath: String,
    salarySlipName: String,
    consent: {
        type: Boolean,
        required: [true, 'Consent is required']
    },
    status: {
        type: String,
        enum: STATUSES,
        default: 'pending'
    },
    source: { type: String, enum: SOURCES, default: 'website' },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    rating: { type: Number, min: 0, max: 5, default: 0 },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    referredByName: String,
    // Kept for a later opening.
    inPool: { type: Boolean, default: false },
    // The job's screening questions as they read on the day, with what this person answered.
    answers: [{ _id: false, question: String, answer: String, flagged: Boolean }],
    // When each stage was reached, for the board and the reports.
    stageHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now }, byName: String }],
    interviews: [{
        round: { type: String, enum: INTERVIEW_ROUNDS, required: true },
        scheduledAt: { type: Date, required: true },
        mode: { type: String, enum: INTERVIEW_MODES, default: 'video' },
        interviewer: { type: String, trim: true, maxlength: 80 },
        outcome: { type: String, enum: INTERVIEW_OUTCOMES, default: 'scheduled' },
        notes: { type: String, trim: true, maxlength: 1000 },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: String,
        meetingLink: { type: String, trim: true, maxlength: 500 },
        // Users who take the interview. Each sees this candidate and gives their own feedback.
        panel: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        feedback: [{
            by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            byName: String,
            skills: { type: Number, min: 1, max: 5 },
            communication: { type: Number, min: 1, max: 5 },
            culture: { type: Number, min: 1, max: 5 },
            recommend: Boolean,
            comments: { type: String, trim: true, maxlength: 2000 },
            at: { type: Date, default: Date.now },
        }],
        feedbackReminded: Boolean,
    }],
    notes: [noteSchema],
    // What the AI said about the résumé against the job. Advice only; it never moves a candidate.
    analysis: {
        _id: false,
        status: { type: String, enum: ['ok', 'failed'] },
        failCode: String,
        error: String,
        score: { type: Number, min: 0, max: 100 },
        verdict: { type: String, enum: ['strong', 'possible', 'weak'] },
        matched: [String],
        missing: [String],
        summary: String,
        experienceYears: Number,
        questions: [String],
        model: String,
        jobHash: String,
        at: Date,
        byName: String,
    },
    appliedAt: {
        type: Date,
        default: Date.now
    }
});

// Whoever changes the status sets `$locals.by` to say who it was.
applicationSchema.pre('save', function recordStage(next) {
    if (this.isNew || this.isModified('status')) this.stageHistory.push({ status: this.status, byName: this.$locals.by });
    next();
});

applicationSchema.index({ appliedAt: -1 });
applicationSchema.index({ email: 1 });
applicationSchema.index({ phone: 1 });
applicationSchema.index({ job: 1, status: 1 });
applicationSchema.index({ job: 1, 'analysis.score': -1 });

applicationSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.hasResume = Boolean(ret.resumePath);
        ret.hasDegree = Boolean(ret.degreePath);
        ret.hasMasters = Boolean(ret.mastersPath);
        ret.hasEngineering = Boolean(ret.engineeringPath);
        ret.hasSalarySlip = Boolean(ret.salarySlipPath);
        delete ret.resumePath;
        delete ret.degreePath;
        delete ret.mastersPath;
        delete ret.engineeringPath;
        delete ret.salarySlipPath;
        delete ret.__v;
        return ret;
    },
});

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
module.exports.SOURCES = SOURCES;
module.exports.INTERVIEW_ROUNDS = INTERVIEW_ROUNDS;
module.exports.INTERVIEW_MODES = INTERVIEW_MODES;
module.exports.INTERVIEW_OUTCOMES = INTERVIEW_OUTCOMES;
