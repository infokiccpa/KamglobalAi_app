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
import { serviceCatalogue } from '../data/services/catalog';
import { AccentTitle } from '../components/page/PageKit';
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
    { href: '#teams', label: 'Service Teams' },
    { href: '#jobs', label: 'Open Roles' },
    { href: '#what-to-expect', label: 'What to Expect' },
    { href: '#benefits', label: 'Benefits' },
    { href: '#culture', label: 'Culture' },
    { href: '#talent', label: 'Apply' },
];

const TEAM_LABELS = {
    'it-technology': 'IT & Technology',
    'ai-media-creative': 'AI Media',
    'business-outsourcing': 'Outsourcing',
    'hr-solutions': 'HR Solutions',
    edtech: 'EdTech',
};

const careerTeams = serviceCatalogue.map((division) => ({
    id: division.id,
    title: TEAM_LABELS[division.id] || division.title,
    desc: division.summary,
    icon: division.icon,
    to: `/services/${division.id}`,
}));

const serviceFilters = [
    { id: 'All', label: 'All services' },
    ...careerTeams.map((team) => ({ id: team.id, label: team.title })),
];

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

const serviceLabel = (job) => serviceFilters.find((item) => item.id === serviceOf(job))?.label || job.team;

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
    const [activeService, setActiveService] = useState('All');

    // Real openings only — never inject sample/fake roles.
    const { status, jobs: apiJobs } = useJobs('', []);
    const jobs = useMemo(
        () => (status === 'ready' || status === 'offline' ? apiJobs.map(toCareersJob) : apiJobs),
        [status, apiJobs],
    );

    const filteredJobs = useMemo(() => {
        return jobs.filter((job) => {
            const haystack = `${job.title} ${job.team || ''} ${job.location || ''}`.toLowerCase();
            const matchesSearch = haystack.includes(searchTerm.toLowerCase());
            const matchesService = activeService === 'All' || serviceOf(job) === activeService;
            return matchesSearch && matchesService;
        });
    }, [jobs, searchTerm, activeService]);

    const handleApply = (job) => {
        if (job.applyTo) navigate(job.applyTo);
        else navigate('/apply-now', { state: { job } });
    };

    const openCountFor = (serviceId) => jobs.filter((job) => serviceOf(job) === serviceId).length;

    const viewTeamRoles = (serviceId) => {
        setActiveService(serviceId);
        setSearchTerm('');
        window.requestAnimationFrame(() => {
            document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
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
                            <Link to="/apply-now" className="car-btn car-btn-ghost">
                                General application
                            </Link>
                        </div>
                        <ul className="car-hero-meta">
                            <li><MapPin size={15} aria-hidden="true" /> Bengaluru &amp; Kuwait</li>
                            <li><Laptop size={15} aria-hidden="true" /> Hybrid &amp; remote-friendly</li>
                            <li><Users size={15} aria-hidden="true" /> Five service divisions</li>
                        </ul>
                    </motion.div>

                    <motion.aside
                        className="car-hero-stat"
                        initial={{ opacity: 0, y: 22 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.55, delay: 0.08 }}
                    >
                        <p className="car-hero-count">
                            <strong>{status === 'loading' ? '–' : jobs.length}</strong>
                            <span>{jobs.length === 1 ? 'Open role' : 'Open roles'}</span>
                        </p>
                        <p className="car-hero-stat-note">
                            {jobs.length === 0
                                ? 'No live openings right now — send a general application and we will keep your profile.'
                                : 'Browse roles below, or apply generally if nothing matches yet.'}
                        </p>
                        <Link to="/apply-now" className="car-hero-stat-link">
                            <Mail size={15} aria-hidden="true" />
                            Send general application
                            <ArrowRight size={14} aria-hidden="true" />
                        </Link>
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

            <section id="teams" className="car-teams" aria-labelledby="car-teams-title">
                <div className="container">
                    <div className="car-section-header car-section-header--left">
                        <Eyebrow>Service Teams</Eyebrow>
                        <AccentTitle
                            as="h2"
                            id="car-teams-title"
                            title="Work across our"
                            accent="services"
                            breakBeforeAccent={false}
                        />
                        <p>
                            Explore the same service lines you see on our services pages. Select a team to filter
                            open roles, or open the service page to learn more.
                        </p>
                    </div>
                    <ul className="car-teams-grid">
                        {careerTeams.map((team) => {
                            const Icon = team.icon;
                            const count = openCountFor(team.id);
                            return (
                                <li key={team.id}>
                                    <article className={`car-team-card${count === 0 ? ' is-empty' : ''}`}>
                                        <div className="car-team-card-main">
                                            <span className="car-team-icon" aria-hidden="true">
                                                <Icon size={18} strokeWidth={1.75} />
                                            </span>
                                            <div className="car-team-copy">
                                                <div className="car-team-card-head">
                                                    <h3>{team.title}</h3>
                                                    <span className={`car-team-count${count > 0 ? ' is-live' : ''}`}>
                                                        {count === 0
                                                            ? 'No openings'
                                                            : `${count} open`}
                                                    </span>
                                                </div>
                                                <p>{team.desc}</p>
                                            </div>
                                        </div>
                                        <div className="car-team-actions">
                                            <button
                                                type="button"
                                                className="car-team-btn"
                                                onClick={() => viewTeamRoles(team.id)}
                                            >
                                                View roles <ArrowRight size={14} aria-hidden="true" />
                                            </button>
                                            <Link to={team.to} className="car-team-link">
                                                Service page <ArrowRight size={13} aria-hidden="true" />
                                            </Link>
                                        </div>
                                    </article>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </section>

            <section id="jobs" className="car-jobs">
                <div className="container">
                    <div className="car-section-header car-section-header--left">
                        <Eyebrow>Open Positions</Eyebrow>
                        <AccentTitle as="h2" title="Current" accent="Opportunities" breakBeforeAccent={false} />
                        <p>Every open role is listed here, under the service it belongs to. Service pages do not repeat these openings.</p>
                    </div>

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
                        <div className="car-filters" role="group" aria-label="Filter by service">
                            {serviceFilters.map((service) => (
                                <button
                                    key={service.id}
                                    type="button"
                                    className={`car-filter-btn${activeService === service.id ? ' car-filter-btn--active' : ''}`}
                                    onClick={() => setActiveService(service.id)}
                                >
                                    {service.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {jobs.length > 0 && (
                        <p className="car-results-count">
                            {filteredJobs.length} {filteredJobs.length === 1 ? 'position' : 'positions'} found
                        </p>
                    )}

                    <AnimatePresence mode="popLayout">
                        {filteredJobs.length === 0 ? (
                            <motion.div
                                key="empty"
                                className="car-jobs-empty"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                            >
                                {status === 'loading' ? (
                                    <p>Loading open positions…</p>
                                ) : jobs.length === 0 ? (
                                    <>
                                        <Briefcase size={22} aria-hidden="true" />
                                        <h3>No open positions right now</h3>
                                        <p>Openings are published on this page only. Send a general application and we will contact you when a matching role opens.</p>
                                        <Link to="/apply-now" className="car-btn car-btn-primary">
                                            General application <ArrowRight size={16} aria-hidden="true" />
                                        </Link>
                                    </>
                                ) : (
                                    <p>No open roles in this service right now. Try another service, or send a general application.</p>
                                )}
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

            <section id="culture" className="car-culture">
                <div className="container">
                    <div className="car-culture-grid">
                        <motion.div
                            className="car-culture-content"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.45 }}
                        >
                            <Eyebrow>Our Culture</Eyebrow>
                            <AccentTitle as="h2" title="Where Innovation Meets" accent="Impact" breakBeforeAccent={false} />
                            <p className="car-lead">
                                We blend breakthrough research with real-world delivery — from AI assistants
                                and enterprise platforms to the intelligent systems that power modern businesses.
                            </p>
                            <p>
                                Our teams work across customer-facing products and internal operations,
                                building at every layer of the AI stack. If you thrive in a collaborative,
                                fast-moving environment with global reach, you&apos;ll fit right in.
                            </p>
                            <div className="car-culture-tags">
                                <span><Users size={14} /> Collaborative teams</span>
                                <span><Laptop size={14} /> Modern tech stack</span>
                                <span><Award size={14} /> KAM Group backed</span>
                            </div>
                        </motion.div>
                        <motion.div
                            className="car-culture-visual"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.45, delay: 0.08 }}
                        >
                            <img
                                src="/images/car-culture-team.webp"
                                alt="KamGlobal AI team collaborating on AI and enterprise technology"
                                loading="lazy"
                            />
                        </motion.div>
                    </div>
                </div>
            </section>

            <section id="talent" className="car-cta">
                <div className="container">
                    <motion.div
                        className="car-cta-card"
                        initial={{ opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.45 }}
                    >
                        <AccentTitle as="h2" title="Don't see the right" accent="role?" breakBeforeAccent={false} />
                        <p>Send a general application and we will contact you when a matching role opens.</p>
                        <div className="car-cta-actions">
                            <Link to="/apply-now" className="car-btn car-btn-primary">
                                General application <ArrowRight size={16} aria-hidden="true" />
                            </Link>
                            <a href="mailto:careers@kamglobalai.com" className="car-btn car-btn-secondary">
                                <Mail size={16} aria-hidden="true" /> careers@kamglobalai.com
                            </a>
                        </div>
                    </motion.div>
                </div>
            </section>
        </div>
    );
};

export default Careers;
