import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';  
import { useNavigate, Link } from 'react-router-dom';
import {
    DollarSign,
    Shield,
    BookOpen,
    Clock,
    ArrowRight,
    Laptop,
    Award,
    Search,
    Mail,
    Briefcase,
    MapPin,
    Users,
} from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { useJobs } from '../lib/useJobs';
import { formatDeadline } from '../lib/deadline';
import { AccentTitle, CtaBand } from '../components/page/PageKit';
import './Careers.css';

const benefits = [
    { icon: DollarSign, title: 'Global Compensation', desc: 'Competitive packages aligned with international standards.' },
    { icon: Shield, title: 'Wellness Support', desc: 'Health and wellness benefits for you and your dependents.' },
    { icon: Clock, title: 'Flexible Work', desc: 'Hybrid and remote-friendly options across time zones.' },
    { icon: BookOpen, title: 'Learning & Growth', desc: 'Access to certifications, training, and mentorship.' },
    { icon: Laptop, title: 'Modern Workspace', desc: 'State-of-the-art labs in Bengaluru and Kuwait.' },
    { icon: Award, title: 'KAM Group Legacy', desc: 'Join a team backed by KAM Group, Kuwait.' },
];

const toCareersJob = (job) => ({ ...job, team: job.department || job.category, skills: [] });

const jumpLinks = [
    { href: '#jobs', label: 'Open Roles' },
    { href: '#what-to-expect', label: 'What to Expect' },
    { href: '#benefits', label: 'Benefits' },
    { href: '#talent', label: 'Apply' },
];

const TEAM_LABELS = {
    'it-technology': 'IT & Technology Solutions & Services',
    'business-outsourcing': 'Outsourcing Solutions & Services',
    'ai-media-creative': 'Digital AI Media & Marketing Solutions',
    'hr-solutions': 'HR Solutions & Services',
    edtech: 'EdTech Products & Solutions',
};

const serviceOf = (job) => {
    const line = String(job.serviceLine || '').toLowerCase();
    const known = {
        technology: 'it-technology',
        'it-technology': 'it-technology',
        operations: 'business-outsourcing',
        'business-outsourcing': 'business-outsourcing',
        hr: 'hr-solutions',
        'hr-solutions': 'hr-solutions',
        'ai-media-creative': 'ai-media-creative',
        edtech: 'edtech',
    };
    if (known[line]) return known[line];
    const blob = `${job.title || ''} ${job.team || ''} ${job.category || ''} ${job.department || ''}`.toLowerCase();
    const rules = [
        ['edtech', ['edtech', 'education', 'learnx', 'tutor', 'school']],
        ['ai-media-creative', ['media', 'creative', 'video', 'design', 'content', 'marketing']],
        ['hr-solutions', ['recruit', 'staffing', 'payroll', 'workforce']],
        ['business-outsourcing', ['outsourc', 'bpo', 'customer', 'support', 'operations', 'virtual']],
        ['it-technology', ['software', 'developer', 'engineer', 'cloud', 'devops', 'data']],
    ];
    const hit = rules.find(([, words]) => words.some((word) => blob.includes(word)));
    return hit ? hit[0] : '';
};

const serviceLabel = (job) => TEAM_LABELS[serviceOf(job)] || job.team || 'Team';

const expectSteps = [
    { title: 'Apply', desc: 'Share your profile for an open role or the talent network.' },
    { title: 'Screening', desc: 'We review fit against the published role requirements.' },
    { title: 'Interviews', desc: 'Conversations with hiring managers and relevant team members.' },
    { title: 'Assessment', desc: 'Role-appropriate exercises when the process requires them.' },
    { title: 'Decision & communication', desc: 'We share the outcome through our recruitment channel.' },
];

const Eyebrow = ({ children, center, lines = true }) => (
    <div className={`car-eyebrow${center ? ' car-eyebrow-center' : ''}${lines ? '' : ' car-eyebrow-nolines'}`}>
        {lines && <span className="car-eyebrow-line" aria-hidden="true" />}
        <span>{children}</span>
    </div>
);

const Careers = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');

    // Real openings only — never inject sample/fake roles.
    const { status, jobs: apiJobs } = useJobs('', []);
    const jobs = useMemo(
        () => (status === 'ready' || status === 'offline' ? apiJobs.map(toCareersJob) : apiJobs),
        [status, apiJobs],
    );

    const filteredJobs = useMemo(() => {
        const q = searchTerm.toLowerCase();
        return jobs.filter((job) => {
            const haystack = `${job.title} ${job.team || ''} ${job.location || ''}`.toLowerCase();
            return haystack.includes(q);
        });
    }, [jobs, searchTerm]);

    const handleApply = (job) => {
        if (job.applyTo) navigate(job.applyTo);
        else navigate('/apply-now', { state: { job } });
    };

    return (
        <div className="careers-page">
            <Helmet>
                <title>Careers at KAM Global AI</title>
                <meta
                    name="description"
                    content="Explore opportunities to contribute to technology, digital delivery, and business operations at KAM Global AI."
                />
            </Helmet>

            <section className="car-hero">
                <div className="car-hero-media" aria-hidden="true">
                    <img
                        src="/images/careers/careers-hero-bg.jpg"
                        alt=""
                        width="1920"
                        height="1080"
                        fetchpriority="high"
                    />
                    <span className="car-hero-shade" />
                </div>

                <div className="container car-hero-layout">
                    <motion.div
                        className="car-hero-copy"
                        initial={{ opacity: 0, y: 22 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.55 }}
                    >
                        <Eyebrow lines={false}>Careers</Eyebrow>
                        <AccentTitle
                            as="h1"
                            title="Build Meaningful Work with"
                            accent="KAM Global AI"
                            breakBeforeAccent={false}
                        />
                        <p>
                            Opportunities across technology, digital delivery, HR, and business support — for people
                            who solve practical problems and ship with clear expectations.
                        </p>
                        <div className="car-hero-actions">
                            <a href="#jobs" className="car-btn car-btn-primary">
                                See open roles <ArrowRight size={16} aria-hidden="true" />
                            </a>
                        </div>
                        <ul className="car-hero-meta">
                            <li><MapPin size={15} aria-hidden="true" /> Bengaluru &amp; Kuwait</li>
                            <li><Laptop size={15} aria-hidden="true" /> Hybrid &amp; remote-friendly</li>
                            <li><Users size={15} aria-hidden="true" /> Five service divisions</li>
                        </ul>
                    </motion.div>

                    <motion.aside
                        className={`car-hero-stat${jobs.length === 0 && status !== 'loading' ? ' car-hero-stat--empty' : ''}`}
                        initial={{ opacity: 0, y: 22 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.55, delay: 0.08 }}
                    >
                        {status === 'loading' ? (
                            <p className="car-hero-count">
                                <strong>–</strong>
                                <span>Open roles</span>
                            </p>
                        ) : jobs.length === 0 ? (
                            <div className="car-hero-empty">
                                <Briefcase size={22} aria-hidden="true" />
                                <p className="car-hero-empty-label">No open roles right now</p>
                            </div>
                        ) : (
                            <p className="car-hero-count">
                                <strong>{jobs.length}</strong>
                                <span>{jobs.length === 1 ? 'Open role' : 'Open roles'}</span>
                            </p>
                        )}
                        <p className="car-hero-stat-note">
                            {jobs.length === 0
                                ? 'No live roles yet — use Apply at the bottom to send a general profile.'
                                : 'Browse roles below. If nothing fits, use Apply at the bottom.'}
                        </p>
                        <a href="#talent" className="car-hero-stat-link">
                            <Mail size={15} aria-hidden="true" />
                            Go to Apply
                            <ArrowRight size={14} aria-hidden="true" />
                        </a>
                    </motion.aside>
                </div>

                <nav className="car-jump-nav" aria-label="Page sections">
                    <div className="container car-jump-nav-inner">
                        {jumpLinks.map((link) => (
                            <a key={link.href} href={link.href} className="car-jump-link">
                                {link.label}
                            </a>
                        ))}
                    </div>
                </nav>
            </section>

            <section id="jobs" className="car-jobs">
                <div className="container">
                    <div className="car-section-header car-section-header--left">
                        <Eyebrow>Open Positions</Eyebrow>
                        <AccentTitle as="h2" title="Current" accent="Opportunities" breakBeforeAccent={false} />
                        <p>
                            {status === 'loading'
                                ? 'Checking live openings…'
                                : jobs.length === 0
                                  ? 'No open roles right now. You can still send a general application below.'
                                  : 'All published openings appear here.'}
                        </p>
                    </div>

                    {status !== 'loading' && jobs.length === 0 && (
                        <div className="car-jobs-empty">
                            <div className="car-jobs-empty-copy">
                                <Briefcase size={22} aria-hidden="true" />
                                <p>No open roles right now</p>
                                <span>Send a general profile and we will keep you in mind for future openings.</span>
                            </div>
                            <div className="car-jobs-empty-actions">
                                <a href="#talent" className="car-btn car-btn-primary">
                                    Go to Apply <ArrowRight size={16} aria-hidden="true" />
                                </a>
                            </div>
                        </div>
                    )}

                    {jobs.length > 0 && (
                        <>
                            <div className="car-jobs-toolbar">
                                <div className="car-search">
                                    <Search size={18} aria-hidden="true" />
                                    <input
                                        type="text"
                                        placeholder="Search by job title or keyword..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        aria-label="Search jobs"
                                    />
                                </div>
                            </div>

                            <p className="car-results-count">
                                {filteredJobs.length} {filteredJobs.length === 1 ? 'position' : 'positions'} found
                            </p>

                            <AnimatePresence mode="popLayout">
                                {filteredJobs.length === 0 ? (
                                    <motion.div
                                        key="empty"
                                        className="car-jobs-empty car-jobs-empty--search"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                    >
                                        <div className="car-jobs-empty-copy">
                                            <p>No roles match that search. Try another keyword, or use Apply below.</p>
                                        </div>
                                        <div className="car-jobs-empty-actions">
                                            <button
                                                type="button"
                                                className="car-btn car-btn-outline"
                                                onClick={() => setSearchTerm('')}
                                            >
                                                Clear search
                                            </button>
                                        </div>
                                    </motion.div>
                                ) : (
                                    filteredJobs.map((job) => (
                                        <motion.article
                                            layout
                                            key={job.id}
                                            className="car-job-card"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                        >
                                            <div className="car-job-main">
                                                <button
                                                    type="button"
                                                    className="car-job-title"
                                                    onClick={() => handleApply(job)}
                                                >
                                                    {job.title}
                                                </button>
                                                <div className="car-job-meta">
                                                    <span><Briefcase size={14} /> {serviceLabel(job)}</span>
                                                    <span><MapPin size={14} /> {job.location}</span>
                                                    {job.experience && (
                                                        <span className="car-job-exp">{job.experience}</span>
                                                    )}
                                                    {job.closesAt && (
                                                        <span><Clock size={14} /> Applications close {formatDeadline(job.closesAt)}</span>
                                                    )}
                                                </div>
                                                <div className="car-skill-tags">
                                                    {job.skills?.map((skill) => (
                                                        <span key={skill} className="car-skill-tag">{skill}</span>
                                                    ))}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className="car-btn car-btn-outline"
                                                onClick={() => handleApply(job)}
                                            >
                                                Apply <ArrowRight size={15} />
                                            </button>
                                        </motion.article>
                                    ))
                                )}
                            </AnimatePresence>
                        </>
                    )}

                    {status === 'loading' && jobs.length === 0 && (
                        <p className="car-jobs-loading">Loading open positions…</p>
                    )}
                </div>
            </section>

            <section id="what-to-expect" className="car-process">
                <div className="container">
                    <div className="car-section-header">
                        <Eyebrow center>What to Expect</Eyebrow>
                        <AccentTitle
                            as="h2"
                            title="A Clear and Respectful Recruitment"
                            accent="Process"
                            breakBeforeAccent={false}
                        />
                        <p>
                            Our process typically includes application, screening, interviews, and — where needed —
                            a role-appropriate assessment. Timelines vary by role; we communicate through the approved
                            recruitment channel.
                        </p>
                    </div>
                    <ol className="car-path">
                        {expectSteps.map((item, i) => (
                            <li key={item.title}>
                                <span>{String(i + 1).padStart(2, '0')}</span>
                                <h3>{item.title}</h3>
                                <p>{item.desc}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section id="benefits" className="car-benefits">
                <div className="container">
                    <div className="car-section-header">
                        <Eyebrow center>Why Join Us</Eyebrow>
                        <AccentTitle as="h2" title="Benefits &" accent="Perks" breakBeforeAccent={false} />
                        <p>We invest in our people with competitive rewards and a culture of continuous growth.</p>
                    </div>

                    <div className="car-benefits-grid">
                        {benefits.map((item, i) => (
                            <motion.div
                                key={item.title}
                                className="car-benefit-card"
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.4, delay: i * 0.05 }}
                            >
                                <span className="car-benefit-icon" aria-hidden="true">
                                    <item.icon size={20} strokeWidth={1.75} />
                                </span>
                                <h3>{item.title}</h3>
                                <p>{item.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            <CtaBand
                id="talent"
                eyebrow="Apply anytime"
                title="Don't see the right"
                accent="role?"
                text="Send a general application and we will contact you when a matching role opens."
                primary={{ label: 'General application', to: '/apply-now' }}
                secondary={{ label: 'recruitment@kamglobalai.com', to: 'mailto:recruitment@kamglobalai.com' }}
            />
        </div>
    );
};

export default Careers;
