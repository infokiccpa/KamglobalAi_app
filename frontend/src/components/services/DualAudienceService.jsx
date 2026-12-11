import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
    ArrowRight,
    Briefcase,
    Building2,
    CheckCircle2,
    Loader2,
    Mail,
    MapPin,
    Phone,
    Send,
    UserRound,
} from 'lucide-react';
import { AccentTitle, Breadcrumbs } from '../page/PageKit';
import './DualAudienceService.css';

const DUAL_DIVISIONS = new Set(['business-outsourcing', 'hr-solutions']);

// eslint-disable-next-line react-refresh/only-export-components
export const isDualAudienceDivision = (divisionId) => DUAL_DIVISIONS.has(divisionId);

const contactMethods = ['Phone Call', 'Email', 'WhatsApp', 'Microsoft Teams'];

const experienceOptions = [
    'Fresher (0 years)',
    '1–2 years',
    '2–4 years',
    '4–6 years',
    '6–8 years',
    '8–10 years',
    '10+ years',
];

const CapabilityCard = ({ label }) => (
    <article className="das-cap" tabIndex={0}>
        <CheckCircle2 size={14} aria-hidden="true" />
        <span>{label}</span>
        <p className="das-cap-tip">Can be scoped into a written proposal for this service.</p>
    </article>
);

const BusinessForm = ({ subject, enquiryType }) => {
    const [status, setStatus] = useState({ type: 'idle', message: '' });
    const [form, setForm] = useState({
        company: '',
        name: '',
        designation: '',
        email: '',
        phone: '',
        message: '',
        contactMethod: 'Phone Call',
        consent: false,
        website: '',
    });

    const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

    const onSubmit = async (event) => {
        event.preventDefault();
        if (!form.consent) {
            setStatus({ type: 'error', message: 'Please confirm the privacy notice before submitting.' });
            return;
        }
        setStatus({ type: 'loading', message: 'Sending enquiry…' });
        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: form.name,
                    email: form.email,
                    phone: form.phone,
                    company: form.company,
                    enquiryType,
                    subject,
                    message: [
                        form.designation ? `Designation: ${form.designation}` : '',
                        form.contactMethod ? `Preferred contact: ${form.contactMethod}` : '',
                        form.message,
                    ].filter(Boolean).join('\n'),
                    consent: form.consent,
                    website: form.website,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.message || 'Unable to send enquiry.');
            setStatus({
                type: 'success',
                message: data.reference
                    ? `Enquiry received. Reference: ${data.reference}`
                    : 'Enquiry received. Our team will review and follow up.',
            });
            setForm({
                company: '',
                name: '',
                designation: '',
                email: '',
                phone: '',
                message: '',
                contactMethod: 'Phone Call',
                consent: false,
                website: '',
            });
        } catch (error) {
            setStatus({ type: 'error', message: error.message || 'Unable to send enquiry.' });
        }
    };

    return (
        <form className="das-form" onSubmit={onSubmit} noValidate>
            <label className="das-hp" aria-hidden="true">
                Website
                <input value={form.website} onChange={(e) => setField('website', e.target.value)} tabIndex={-1} autoComplete="off" />
            </label>
            <label>
                <span className="das-label">Company Name <span className="das-req">*</span></span>
                <input required value={form.company} onChange={(e) => setField('company', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Contact Person <span className="das-req">*</span></span>
                <input required value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Designation</span>
                <input value={form.designation} onChange={(e) => setField('designation', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Corporate Email <span className="das-req">*</span></span>
                <input required type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Phone <span className="das-req">*</span></span>
                <input required value={form.phone} onChange={(e) => setField('phone', e.target.value)} />
            </label>
            <label className="das-form-full">
                <span className="das-label">Requirements <span className="das-req">*</span></span>
                <textarea required rows={3} value={form.message} onChange={(e) => setField('message', e.target.value)} />
            </label>
            <fieldset className="das-form-full">
                <legend>Preferred contact method</legend>
                <div className="das-radios">
                    {contactMethods.map((method) => (
                        <label key={method} className={form.contactMethod === method ? 'is-on' : ''}>
                            <input
                                type="radio"
                                name="contactMethod"
                                checked={form.contactMethod === method}
                                onChange={() => setField('contactMethod', method)}
                            />
                            {method}
                        </label>
                    ))}
                </div>
            </fieldset>
            <label className="das-consent das-form-full">
                <input
                    type="checkbox"
                    checked={form.consent}
                    onChange={(e) => setField('consent', e.target.checked)}
                />
                <span>
                    I agree to the <Link to="/privacy">privacy notice</Link> for this business enquiry.
                </span>
            </label>
            {status.message && (
                <p className={`das-status das-status--${status.type}`} role="status">
                    {status.message}
                </p>
            )}
            <button type="submit" className="das-submit" disabled={status.type === 'loading'}>
                {status.type === 'loading' ? <Loader2 size={16} className="das-spin" /> : <Send size={16} />}
                Submit Enquiry
                <ArrowRight size={15} aria-hidden="true" />
            </button>
        </form>
    );
};

const TalentForm = ({ categoryTitle, divisionTitle }) => {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        experience: '',
        location: '',
        preferredRole: categoryTitle,
    });

    const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

    const onSubmit = (event) => {
        event.preventDefault();
        const [firstName, ...rest] = form.name.trim().split(/\s+/);
        sessionStorage.setItem(
            'kga-apply-prefill',
            JSON.stringify({
                firstName: firstName || '',
                lastName: rest.join(' '),
                email: form.email,
                phone: form.phone,
                experience: form.experience,
                city: form.location,
                position: form.preferredRole || categoryTitle,
                source: `${divisionTitle} · ${categoryTitle}`,
            }),
        );
        navigate(`/apply-now?position=${encodeURIComponent(form.preferredRole || categoryTitle)}`);
    };

    return (
        <form className="das-form" onSubmit={onSubmit}>
            <label>
                <span className="das-label">Full Name <span className="das-req">*</span></span>
                <input required value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Email Address <span className="das-req">*</span></span>
                <input required type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Phone / WhatsApp <span className="das-req">*</span></span>
                <input required value={form.phone} onChange={(e) => setField('phone', e.target.value)} />
            </label>
            <label>
                <span className="das-label">Total Experience <span className="das-req">*</span></span>
                <select required value={form.experience} onChange={(e) => setField('experience', e.target.value)}>
                    <option value="">Select experience</option>
                    {experienceOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                    ))}
                </select>
            </label>
            <label>
                <span className="das-label">Current Location <span className="das-req">*</span></span>
                <input required value={form.location} onChange={(e) => setField('location', e.target.value)} placeholder="City / Country" />
            </label>
            <label className="das-form-full">
                <span className="das-label">Preferred Opportunity <span className="das-req">*</span></span>
                <input required value={form.preferredRole} onChange={(e) => setField('preferredRole', e.target.value)} />
            </label>
            <p className="das-form-note das-form-full">
                Next step opens the full application form so you can upload your CV and complete remaining details.
            </p>
            <button type="submit" className="das-submit das-submit--talent">
                <UserRound size={16} aria-hidden="true" />
                Continue Application
                <ArrowRight size={15} aria-hidden="true" />
            </button>
            <Link to="/careers" className="das-secondary-link">
                Or browse open roles on Careers
            </Link>
        </form>
    );
};

/**
 * Dual business/talent service layout for Outsourcing and HR category pages.
 * Lane is controlled by ?for=business|talent (default business).
 */
const DualAudienceService = ({
    division,
    category,
    capabilities,
    crumbs,
    banner = null,
    benefits = [
        'Scoped delivery with clear responsibilities',
        'Flexible engagement models',
        'Regular reviews and transparent reporting',
        'Single accountable delivery contact',
    ],
    talentPoints = [
        'Work on global delivery projects',
        'Career growth and skill development',
        'Learn modern tools and workflows',
        'Collaborative multinational teams',
    ],
}) => {
    const [params, setParams] = useSearchParams();
    const lane = params.get('for') === 'talent' ? 'talent' : 'business';
    const Icon = category.icon || division.icon;
    const businessLabel = division.id === 'hr-solutions'
        ? 'Request an HR Solutions Proposal'
        : 'Request an Outsourcing Proposal';
    const talentLabel = division.id === 'hr-solutions'
        ? 'Apply for HR Opportunities'
        : `Apply as a ${category.title.replace(/Outsourcing/i, '').trim() || 'Professional'}`;

    const setLane = (next) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set('for', next);
        setParams(nextParams, { replace: true });
    };

    return (
        <section className="das" aria-labelledby="das-title">
            <div className="container das-shell">
                <Breadcrumbs crumbs={crumbs} />

                <div className={`das-hero${banner ? ' das-hero--banner' : ''}`}>
                    <div className="das-hero-copy">
                        <span className="das-hero-icon" aria-hidden="true">
                            <Icon size={22} strokeWidth={1.9} />
                        </span>
                        <div>
                            <p className="das-kicker">{division.title}</p>
                            <AccentTitle as="h1" id="das-title" title={category.title} />
                            <p className="das-sub">{category.summary}</p>
                        </div>
                    </div>
                    {banner?.image && (
                        <div className="das-hero-visual">
                            <img
                                src={banner.image}
                                alt={banner.alt || category.title}
                                width={960}
                                height={540}
                                loading="eager"
                                decoding="async"
                            />
                        </div>
                    )}
                </div>

                <div className="das-lanes" role="tablist" aria-label="Choose audience">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={lane === 'business'}
                        className={`das-lane${lane === 'business' ? ' is-active' : ''}`}
                        onClick={() => setLane('business')}
                    >
                        <Building2 size={16} aria-hidden="true" />
                        For companies
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={lane === 'talent'}
                        className={`das-lane${lane === 'talent' ? ' is-active' : ''}`}
                        onClick={() => setLane('talent')}
                    >
                        <UserRound size={16} aria-hidden="true" />
                        For job seekers
                    </button>
                </div>

                <div className="das-grid">
                    <div className="das-main">
                        <article className="das-panel">
                            <h2>Service overview</h2>
                            <p>
                                {lane === 'business'
                                    ? `This page is for organisations that want ${category.title.toLowerCase()} delivered under a written scope.`
                                    : `This page helps professionals interested in ${category.title.toLowerCase()} roles start an application.`}
                            </p>
                        </article>

                        <article className="das-panel">
                            <h2>{lane === 'business' ? 'What we can deliver' : 'Where you can contribute'}</h2>
                            <div className="das-caps">
                                {capabilities.slice(0, 8).map((item) => (
                                    <CapabilityCard key={item} label={item} />
                                ))}
                            </div>
                            <p className="das-hint">Hover a card for a quick note. Tap works the same on mobile.</p>
                        </article>

                        <article className="das-panel">
                            <h2>{lane === 'business' ? 'Key benefits' : 'Why join this delivery line'}</h2>
                            <ul className="das-benefits">
                                {(lane === 'business' ? benefits : talentPoints).map((item) => (
                                    <li key={item}>
                                        <CheckCircle2 size={15} aria-hidden="true" />
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </article>

                    </div>

                    <aside className="das-side" aria-label={lane === 'business' ? 'Business enquiry form' : 'Talent application'}>
                        <div className={`das-form-card das-form-card--${lane}`}>
                            <header className="das-form-head">
                                <span className="das-form-head-icon" aria-hidden="true">
                                    {lane === 'business' ? <Briefcase size={18} /> : <UserRound size={18} />}
                                </span>
                                <div>
                                    <strong>{lane === 'business' ? businessLabel : talentLabel}</strong>
                                    <small>
                                        {lane === 'business'
                                            ? 'For companies, employers and decision-makers'
                                            : 'For individuals, professionals and job seekers'}
                                    </small>
                                </div>
                            </header>

                            {lane === 'business' ? (
                                <BusinessForm
                                    subject={`${category.title} — ${division.title}`}
                                    enquiryType={division.enquiryType}
                                />
                            ) : (
                                <TalentForm
                                    categoryTitle={category.title}
                                    divisionTitle={division.title}
                                />
                            )}

                            <ul className="das-form-meta">
                                <li><Mail size={14} aria-hidden="true" /> Reviewed by our team</li>
                                <li><Phone size={14} aria-hidden="true" /> Follow-up on your preferred channel</li>
                                <li><MapPin size={14} aria-hidden="true" /> India · Kuwait · global delivery</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </section>
    );
};

export default DualAudienceService;
