import {
    AnimatePresence,
    motion,
    MotionConfig,
    useReducedMotion,
    useScroll,
    useTransform,
} from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import IsoBadge from '../components/IsoBadge';
import { Helmet } from 'react-helmet-async';
import {
    ArrowRight,
    ArrowUpRight,
    Users,
    Handshake,
    GraduationCap,
    BookOpen,
    Brain,
    Building2,
    Headset,
    ClipboardCheck,
    UserSearch,
    HeartPulse,
    ShoppingCart,
    Landmark,
    Truck,
    Search,
    FileText,
    Puzzle,
    Rocket,
    Code2,
    Briefcase,
    RefreshCw,
    BarChart3,
    Clock,
    FileText,
} from 'lucide-react';
import HeroShowcase from '../components/HeroShowcase';
import IndustriesCoverflow from '../components/IndustriesCoverflow';
import Flag from '../components/Flag';
import { networkCountries } from '../data/countries';
import { COMPANY_PROFILE } from '../data/companyProfile';
import { OFFICE_SCHEDULES, localTime, useNow } from '../lib/officeHours';
import { Reveal } from '../components/motion/Reveal';
import { AccentTitle, Faq } from '../components/page/PageKit';
import { HOME_FAQS } from '../data/marketingFaqs';
import {
    EASE_OUT,
    VIEWPORT,
    fadeUpItem,
    staggerParent,
} from '../components/motion/motionPresets';
import { request } from '../lib/api';
import './Home.css';
import './HomeDepth.css';

const products = [
    {
        theme: 'learnx',
        badge: 'Live',
        title: 'LearnX',
        tag: 'School ERP & LMS',
        desc: 'School ERP, LMS and AI Academic Studio for CBSE, ICSE and State Boards.',
        to: '/products/learnx',
        icon: GraduationCap,
        domain: 'learnx.school',
        preview: 'learnx',
        points: ['Fees & admissions', 'AI Academic Studio', 'Parent alerts'],
    },
    {
        theme: 'edu',
        badge: 'Live',
        title: 'EduAiTutors',
        tag: 'NEET & JEE Coaching',
        desc: 'Live coaching with AI mocks, mentorship and GCC-friendly batches.',
        to: '/products/eduaitutors',
        icon: BookOpen,
        domain: 'eduaitutors.com',
        preview: 'edu',
        points: ['AI mock tests', 'Mentor reviews', 'GCC batches'],
    },
    {
        theme: 'lms',
        badge: 'Live',
        title: 'AI-Powered LMS',
        tag: 'Pre-KG to Grade 12',
        desc: 'Adaptive learning with multi-role access and clear progress analytics.',
        to: '/products/ai-powered-lms',
        icon: Brain,
        domain: 'kam.eduaitutors.online',
        preview: 'lms',
        points: ['Adaptive paths', 'Progress rings', 'Multi-role access'],
    },
    {
        theme: 'hr',
        badge: 'Live',
        title: 'Kam Global HR',
        tag: 'Staffing · Payroll · HRMS',
        desc: 'Recruitment, staffing and payroll with HRMS and ATS visibility.',
        to: '/products/kam-global-hr',
        icon: Users,
        domain: 'kamglobalhr.com',
        preview: 'hr',
        points: ['ATS pipeline', 'Payroll runs', 'Staffing desks'],
    },
];

const industries = [
    { icon: GraduationCap, title: 'Education & EdTech', desc: 'School operations, learning platforms, and student support — informed by our own LearnX and EduAiTutors products.', to: '/industries/education', image: '/images/pages/pg-ind-education.webp' },
    { icon: HeartPulse, title: 'Healthcare', desc: 'Patient communication, scheduling support, back-office processing, and secure digital systems.', to: '/industries/healthcare', image: '/images/pages/pg-ind-healthcare.webp' },
    { icon: ShoppingCart, title: 'Retail & E-commerce', desc: 'Storefront and app development, order support, customer service, and catalogue operations.', to: '/industries/retail-ecommerce', image: '/images/pages/pg-ind-retail.webp' },
    { icon: Landmark, title: 'Banking, Finance & FinTech', desc: 'Process digitisation, customer onboarding support, and document-heavy back-office work.', to: '/industries/fintech', image: '/images/pages/pg-ind-fintech.webp' },
    { icon: Truck, title: 'Logistics & Supply Chain', desc: 'Tracking and reporting platforms, dispatch coordination, and operations support.', to: '/industries/logistics', image: '/images/pages/pg-ind-logistics.webp' },
    { icon: Building2, title: 'Real Estate', desc: 'CRM and portal development, enquiry handling, and administrative support.', to: '/industries/real-estate', image: '/images/pages/pg-ind-real-estate.webp' },
];

const processSteps = [
    {
        icon: Search,
        title: 'Discover',
        desc: 'Understand your goals, current setup, and the challenge behind the request.',
        outcome: 'Shared understanding of the challenge',
    },
    {
        icon: FileText,
        title: 'Define',
        desc: 'Document scope, requirements, priorities, and how success will be measured.',
        outcome: 'Documented scope you approve',
    },
    {
        icon: Puzzle,
        title: 'Match',
        desc: 'Confirm the right capabilities, delivery engine, and engagement model.',
        outcome: 'Recommended delivery approach',
    },
    {
        icon: Handshake,
        title: 'Agree',
        desc: 'Align on timelines, roles, communication, and service expectations.',
        outcome: 'Clear commitments on both sides',
    },
    {
        icon: Rocket,
        title: 'Deliver',
        desc: 'Execute with regular reviews and transparent reporting as needs evolve.',
        outcome: 'Delivery that adapts with you',
    },
];

const processPromises = [
    { icon: ClipboardCheck, text: 'Scope agreed before work begins' },
    { icon: RefreshCw, text: 'Regular reviews throughout delivery' },
    { icon: BarChart3, text: 'Transparent reporting as needs evolve' },
];

const whoFocus = [
    {
        n: '01',
        title: 'Clients',
        note: 'Scope an engagement, then choose a service.',
        preview: 'For companies and decision-makers',
        cta: 'Continue as a client',
        to: '/about#for-clients',
        icon: Briefcase,
    },
    {
        n: '02',
        title: 'Partners',
        note: 'Deliver or sell with us — not a job application.',
        preview: 'For delivery and channel partners',
        cta: 'Continue as a partner',
        to: '/about#for-partners',
        icon: Handshake,
    },
    {
        n: '03',
        title: 'Job seekers',
        note: 'Browse open roles by service line.',
        preview: 'For individuals and professionals',
        cta: 'View open roles',
        to: '/careers#jobs',
        icon: UserSearch,
    },
];

const presence = [
    { role: 'Strategic HQ', title: 'Kuwait', code: 'KW', utc: 'UTC+3', icon: Building2, angle: -90, desc: 'Parent company backing through KAM Group — regional trust, client relationships, and enterprise governance.' },
    { role: 'Technology Engine', title: 'India', code: 'IN', utc: 'UTC+5:30', icon: Code2, angle: 30, desc: 'Technology and delivery center — engineering excellence, AI products, and scalable offshore operations.' },
    { role: 'Operations Engine', title: 'Philippines', code: 'PH', utc: 'UTC+8', icon: Headset, angle: 150, desc: 'Business operations capacity — customer experience, sales support, BPO, and recruitment process outsourcing.' },
];

const partnerMarkets = networkCountries.filter((c) => c.type === 'partner');

const orbitPoint = (angle, radius) => ({
    left: `${50 + radius * Math.cos((angle * Math.PI) / 180)}%`,
    top: `${50 + radius * Math.sin((angle * Math.PI) / 180)}%`,
});

const PresenceNetwork = () => {
    const [active, setActive] = useState(0);
    const reduceMotion = useReducedMotion();
    const now = useNow();

    return (
        <div className="hm-net">
            <Reveal className="hm-net-stage" y={24}>
                <div className="hm-net-orbit">
                    <svg className="hm-net-rings" viewBox="0 0 100 100" aria-hidden="true">
                        <circle cx="50" cy="50" r="44" className="hm-net-ring hm-net-ring--outer" />
                        <circle cx="50" cy="50" r="27" className="hm-net-ring" />
                        <circle cx="50" cy="50" r="13" className="hm-net-ring hm-net-ring--core" />
                        {presence.map((p, i) => {
                            const rad = (p.angle * Math.PI) / 180;
                            const d = `M50 50 L${50 + 27 * Math.cos(rad)} ${50 + 27 * Math.sin(rad)}`;
                            return (
                                <g key={p.code}>
                                    <path d={d} className={'hm-net-spoke' + (i === active ? ' is-lit' : '')} />
                                    {!reduceMotion && (
                                        <circle r="0.9" className="hm-net-pulse">
                                            <animateMotion dur={`${2.4 + i * 0.6}s`} repeatCount="indefinite" path={d} />
                                        </circle>
                                    )}
                                </g>
                            );
                        })}
                    </svg>

                    <div className="hm-net-partners" aria-hidden="true">
                        {partnerMarkets.map((c, i) => (
                            <span key={c.code} className="hm-net-partner" style={orbitPoint(-90 + (i * 360) / partnerMarkets.length, 44)}>
                                <span className="hm-net-partner-inner">
                                    <Flag code={c.code} round />
                                    <small>{c.name}</small>
                                </span>
                            </span>
                        ))}
                    </div>

                    <span className="hm-net-core" aria-hidden="true">
                        <img src="/logo.png?v=9" alt="" width="558" height="320" loading="lazy" />
                    </span>

                    {presence.map((p, i) => (
                        <span
                            key={p.code}
                            className={'hm-net-hub' + (i === active ? ' is-active' : '')}
                            style={orbitPoint(p.angle, 27)}
                            onMouseEnter={() => setActive(i)}
                            aria-hidden="true"
                        >
                            <Flag code={p.code} round />
                            <span className="hm-net-hub-label">
                                <strong>{p.title}</strong>
                                <small>{p.role}</small>
                            </span>
                        </span>
                    ))}
                </div>
                <div className="hm-net-legend" aria-hidden="true">
                    <span><i className="hm-net-key hm-net-key--hub" /> Delivery hub</span>
                    <span><i className="hm-net-key hm-net-key--partner" /> Partner market</span>
                </div>
            </Reveal>

            <div className="hm-net-side">
                <motion.ul className="hm-net-list" {...gridMotion(0.12, 0.2)}>
                    {presence.map((p, i) => (
                        <motion.li key={p.code} variants={fadeUpItem}>
                            <button
                                type="button"
                                className={'hm-net-card' + (i === active ? ' is-active' : '')}
                                onMouseEnter={() => setActive(i)}
                                onFocus={() => setActive(i)}
                                onClick={() => setActive(i)}
                                aria-pressed={i === active}
                            >
                                <Flag code={p.code} className="hm-net-card-flag" />
                                <span className="hm-net-card-body">
                                    <span className="hm-net-card-head">
                                        <span className="hm-presence-role">{p.role}</span>
                                        <span className="hm-net-time">
                                            <Clock size={12} aria-hidden="true" />
                                            {localTime(OFFICE_SCHEDULES[p.code].timeZone, now)} · {p.utc}
                                        </span>
                                    </span>
                                    <strong className="hm-net-card-title">{p.title}</strong>
                                    <span className="hm-net-card-desc">{p.desc}</span>
                                </span>
                            </button>
                        </motion.li>
                    ))}
                </motion.ul>
            </div>
        </div>
    );
};

const gridMotion = (stagger = 0.08, delay = 0) => ({
    variants: staggerParent(stagger, delay),
    initial: 'hidden',
    whileInView: 'show',
    viewport: VIEWPORT,
});

const WhoWeAreSection = () => {
    const sectionRef = useRef(null);
    const reduced = useReducedMotion();
    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ['start end', 'end start'],
    });
    const photoY = useTransform(scrollYProgress, [0, 1], reduced ? ['0%', '0%'] : ['-2%', '3%']);
    const photoScale = useTransform(scrollYProgress, [0, 1], reduced ? [1, 1] : [1.03, 1]);

    return (
        <section className="hm-about hm-who" id="who-we-are" aria-labelledby="hm-who-title" ref={sectionRef}>
            <div className="container">
                <Reveal y={20}>
                    <header className="hm-who-head">
                        <p className="hm-who-kicker">Who We Are</p>
                        <AccentTitle
                            as="h2"
                            id="hm-who-title"
                            className="hm-who-title"
                            title="Technology, Talent, Operations"
                            accent={'and\u00A0Media'}
                        />
                        <p className="hm-who-lead">
                            One global partner for technology, creative, outsourcing, HR and EdTech — backed by
                            KAM Global.
                        </p>
                    </header>
                </Reveal>

                <div className="hm-who-grid">
                    <Reveal className="hm-who-photo" y={16}>
                        <div className="hm-who-frame">
                            <motion.img
                                src="/images/hm-who-team.jpg"
                                alt="KAM Global AI professional team in a modern office"
                                loading="lazy"
                                width="1280"
                                height="960"
                                style={{ y: photoY, scale: photoScale }}
                            />
                        </div>
                    </Reveal>

                    <Reveal className="hm-who-panel" delay={0.08} y={18}>
                        <p className="hm-who-panel-label">Choose your path</p>
                        <motion.ol className="hm-who-lines" {...gridMotion(0.08, 0.05)}>
                            {whoFocus.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <motion.li key={item.n} variants={fadeUpItem}>
                                        <Link to={item.to} className="hm-who-line">
                                            <span className="hm-who-line-icon" aria-hidden="true">
                                                <Icon size={16} strokeWidth={2.2} />
                                            </span>
                                            <span className="hm-who-line-copy">
                                                <span className="hm-who-line-top">
                                                    <span className="hm-who-num">{item.n}</span>
                                                    <strong className="hm-who-name">{item.title}</strong>
                                                </span>
                                                <span className="hm-who-note">{item.note}</span>
                                                <span className="hm-who-preview">
                                                    <span>{item.preview}</span>
                                                    <span className="hm-who-preview-cta">
                                                        {item.cta} <ArrowRight size={13} aria-hidden="true" />
                                                    </span>
                                                </span>
                                            </span>
                                            <ArrowRight size={16} aria-hidden="true" className="hm-who-line-arrow" />
                                        </Link>
                                    </motion.li>
                                );
                            })}
                        </motion.ol>

                        <div className="hm-who-foot">
                            <div className="hm-who-iso">
                                <IsoBadge />
                            </div>
                            <Link to="/about" className="hm-btn hm-btn-primary">
                                About KAM Global AI <ArrowRight size={15} />
                            </Link>
                        </div>
                    </Reveal>
                </div>
            </div>
        </section>
    );
};

const ProcessJourney = () => {
    const trackRef = useRef(null);
    const reduced = useReducedMotion();
    const [active, setActive] = useState(-1);
    const { scrollYProgress } = useScroll({
        target: trackRef,
        offset: ['start 0.88', 'end 0.42'],
    });
    const lineFill = useTransform(scrollYProgress, [0, 1], reduced ? ['100%', '100%'] : ['8%', '100%']);

    return (
        <div className="hm-work" ref={trackRef}>
            <div className="hm-work-track" aria-hidden="true">
                <span className="hm-work-track-base" />
                <motion.span className="hm-work-track-fill" style={{ width: lineFill }} />
                {processSteps.map((step, index) => (
                    <span
                        key={step.title}
                        className={`hm-work-node${active === -1 || index <= active ? ' is-on' : ''}${active === index ? ' is-current' : ''}`}
                    >
                        {String(index + 1).padStart(2, '0')}
                    </span>
                ))}
            </div>
            <motion.ol
                className={`hm-work-steps${active >= 0 ? ' is-linking' : ''}`}
                {...gridMotion(0.07, 0.05)}
                onMouseLeave={() => setActive(-1)}
            >
                {processSteps.map((step, index) => {
                    const Icon = step.icon;
                    const linked = active >= 0 && index <= active;
                    return (
                        <motion.li
                            key={step.title}
                            className={`hm-work-step${linked ? ' is-linked' : ''}${active === index ? ' is-current' : ''}`}
                            variants={fadeUpItem}
                            onMouseEnter={() => setActive(index)}
                            onFocus={() => setActive(index)}
                        >
                            {index < processSteps.length - 1 ? (
                                <span className={`hm-work-join${linked && index < active ? ' is-on' : ''}${active === index ? ' is-current' : ''}`} aria-hidden="true">
                                    <i />
                                    <ArrowRight size={12} />
                                </span>
                            ) : null}
                            <span className="hm-work-step-head">
                                <span className="hm-work-step-icon" aria-hidden="true">
                                    <Icon size={17} strokeWidth={2} />
                                </span>
                                <span className="hm-work-step-index" aria-hidden="true">
                                    Step {String(index + 1).padStart(2, '0')}
                                </span>
                            </span>
                            <h3>{step.title}</h3>
                            <p>{step.desc}</p>
                            <span className="hm-work-step-out">
                                {step.outcome}
                                {index < processSteps.length - 1 ? (
                                    <em>Leads to {processSteps[index + 1].title}</em>
                                ) : (
                                    <em>Closes the loop with review</em>
                                )}
                            </span>
                        </motion.li>
                    );
                })}
            </motion.ol>
            <ul className="hm-work-promises">
                {processPromises.map((item, index) => {
                    const Icon = item.icon;
                    return (
                        <li key={item.text}>
                            <span className="hm-work-promise-dot" aria-hidden="true">{index + 1}</span>
                            <Icon size={16} aria-hidden="true" />
                            {item.text}
                            {index < processPromises.length - 1 ? (
                                <span className="hm-work-promise-link" aria-hidden="true" />
                            ) : null}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

const CLIENTS = [
    { name: '9to6 Consultants', src: '/images/clients/9to6-consultants.png', sector: 'Consultancy' },
    { name: 'CGrey', src: '/images/clients/cgrey.png', sector: 'Campus partner', href: 'https://cgrey.co' },
    { name: 'G.P.P. Education Trust', src: '/images/clients/gpp-education-trust.jpg', sector: 'Education trust' },
];

const ClientTrust = () => (
    <aside className="hm-clients" aria-labelledby="hm-clients-title">
        <header className="hm-clients-copy">
            <p className="hm-who-kicker">Clients</p>
            <div className="hm-clients-heading">
                <h3 id="hm-clients-title" className="hm-clients-title">
                    Trusted by teams we work with
                </h3>
                <p className="hm-clients-note">
                    Education trusts, consultancies and campus partners.
                </p>
            </div>
        </header>
        <ul className="hm-clients-list">
            {CLIENTS.map((client) => {
                const body = (
                    <>
                        <span className="hm-clients-mark">
                            <img src={client.src} alt={`${client.name} logo`} loading="lazy" decoding="async" />
                        </span>
                        <span className="hm-clients-meta">
                            <strong>{client.name}</strong>
                            <small>{client.sector}</small>
                        </span>
                    </>
                );
                return (
                    <li key={client.name}>
                        {client.href ? (
                            <a
                                href={client.href}
                                className="hm-clients-card"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {body}
                            </a>
                        ) : (
                            <div className="hm-clients-card">{body}</div>
                        )}
                    </li>
                );
            })}
        </ul>
    </aside>
);

const ProductPreview = ({ kind }) => {
    if (kind === 'learnx') {
        return (
            <div className="hm-pv hm-pv--learnx" aria-hidden="true">
                <div className="hm-pv-chrome">
                    <span /><span /><span />
                    <em>portal.yourschool.edu</em>
                </div>
                <div className="hm-pv-lx">
                    <div className="hm-pv-lx-roles">
                        <b>Admin</b><span>Teacher</span><span>Parent</span>
                    </div>
                    <div className="hm-pv-lx-stats">
                        <div><small>Attendance</small><strong>96%</strong></div>
                        <div><small>Fees today</small><strong>₹1.2L</strong></div>
                        <div><small>Open tickets</small><strong>07</strong></div>
                    </div>
                    <ul className="hm-pv-lx-list">
                        <li><i /> Timetable published <b>Done</b></li>
                        <li><i /> Bus ETA alerts <b>Live</b></li>
                        <li><i /> Fee reminders queued <b>42</b></li>
                    </ul>
                </div>
            </div>
        );
    }
    if (kind === 'edu') {
        return (
            <div className="hm-pv hm-pv--edu" aria-hidden="true">
                <div className="hm-pv-chrome">
                    <span /><span /><span />
                    <em>eduaitutors.com/mocks</em>
                </div>
                <div className="hm-pv-edu">
                    <div className="hm-pv-edu-top">
                        <div>
                            <small>NEET · Mock 12</small>
                            <strong>Gap report ready</strong>
                        </div>
                        <b>74s / Q</b>
                    </div>
                    <div className="hm-pv-edu-bars">
                        <div><span>Physics</span><i style={{ '--w': '42%' }} /><b>42%</b></div>
                        <div><span>Chemistry</span><i style={{ '--w': '58%' }} /><b>58%</b></div>
                        <div><span>Biology</span><i style={{ '--w': '81%' }} /><b>81%</b></div>
                    </div>
                </div>
            </div>
        );
    }
    if (kind === 'lms') {
        return (
            <div className="hm-pv hm-pv--lms" aria-hidden="true">
                <div className="hm-pv-chrome">
                    <span /><span /><span />
                    <em>kam.eduaitutors.online</em>
                </div>
                <div className="hm-pv-lms">
                    <div className="hm-pv-lms-ring">
                        <svg viewBox="0 0 72 72">
                            <circle cx="36" cy="36" r="28" className="hm-pv-ring-track" />
                            <circle cx="36" cy="36" r="28" className="hm-pv-ring-fill" />
                        </svg>
                        <strong>86%</strong>
                    </div>
                    <ul>
                        <li>Revise · Cell structure</li>
                        <li>Quiz · 10 questions</li>
                        <li>Live · Algebra basics</li>
                    </ul>
                </div>
            </div>
        );
    }
    return (
        <div className="hm-pv hm-pv--hr" aria-hidden="true">
            <div className="hm-pv-chrome">
                <span /><span /><span />
                <em>kamglobalhr.com/ats</em>
            </div>
            <div className="hm-pv-hr">
                <div className="hm-pv-hr-cols">
                    <div><small>Sourced</small><strong>128</strong></div>
                    <div><small>Interview</small><strong>34</strong></div>
                    <div><small>Offered</small><strong>11</strong></div>
                    <div><small>Joined</small><strong>08</strong></div>
                </div>
                <div className="hm-pv-hr-row"><span>Payroll run</span><b>Mar cycle · ready</b></div>
                <div className="hm-pv-hr-row"><span>Open roles</span><b>19 active</b></div>
            </div>
        </div>
    );
};

const ProductShowcase = () => {
    const reduced = useReducedMotion();
    const [active, setActive] = useState(0);
    const product = products[active];
    const Icon = product.icon;

    return (
        <div className="hm-prod-switch">
            <motion.ul className="hm-prod-rail" {...gridMotion(0.08, 0.04)} role="tablist" aria-label="Products">
                {products.map((item, index) => {
                    const ItemIcon = item.icon;
                    const isActive = active === index;
                    return (
                        <motion.li key={item.title} variants={fadeUpItem}>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                className={`hm-prod-tab hm-prod-tab--${item.theme}${isActive ? ' is-active' : ''}`}
                                onMouseEnter={() => setActive(index)}
                                onFocus={() => setActive(index)}
                                onClick={() => setActive(index)}
                            >
                                <span className="hm-prod-tab-ico" aria-hidden="true">
                                    <ItemIcon size={16} strokeWidth={2.1} />
                                </span>
                                <span className="hm-prod-tab-copy">
                                    <strong>{item.title}</strong>
                                    <small>{item.tag}</small>
                                </span>
                                <span className="hm-prod-tab-live">
                                    <i aria-hidden="true" />
                                    {item.badge}
                                </span>
                            </button>
                        </motion.li>
                    );
                })}
            </motion.ul>

            <AnimatePresence mode="wait">
                <motion.div
                    key={product.title}
                    className={`hm-prod-stage-card hm-prod-stage-card--${product.theme}`}
                    role="tabpanel"
                    initial={reduced ? false : { opacity: 0, y: 18, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduced ? undefined : { opacity: 0, y: -12, scale: 0.98 }}
                    transition={{ duration: 0.35, ease: EASE_OUT }}
                >
                    <div className="hm-prod-stage-copy">
                        <span className="hm-prod-stage-kicker">
                            <Icon size={15} aria-hidden="true" />
                            {product.domain}
                        </span>
                        <h3>{product.title}</h3>
                        <p>{product.desc}</p>
                        <ul className="hm-prod-stage-points">
                            {product.points.map((point) => (
                                <li key={point}>{point}</li>
                            ))}
                        </ul>
                        <Link to={product.to} className="hm-prod-stage-cta">
                            Open {product.title}
                            <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                    </div>
                    <div className="hm-prod-stage-visual">
                        <ProductPreview kind={product.preview} />
                    </div>
                </motion.div>
            </AnimatePresence>
        </div>
    );
};

const ProductsSection = () => {
    const sectionRef = useRef(null);
    const reduced = useReducedMotion();
    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ['start end', 'end start'],
    });
    const glowY = useTransform(scrollYProgress, [0, 1], reduced ? ['0%', '0%'] : ['-10%', '16%']);
    const glowScale = useTransform(scrollYProgress, [0, 1], reduced ? [1, 1] : [0.94, 1.08]);
    const stageY = useTransform(scrollYProgress, [0.18, 0.5], reduced ? [0, 0] : [32, 0]);
    const stageOpacity = useTransform(scrollYProgress, [0.14, 0.4], reduced ? [1, 1] : [0.45, 1]);

    return (
        <section
            className="hm-products hm-prod-section"
            id="products"
            aria-labelledby="hm-products-title"
            ref={sectionRef}
        >
            <motion.span className="hm-prod-orb hm-prod-orb--a" style={{ y: glowY, scale: glowScale }} aria-hidden="true" />
            <motion.span className="hm-prod-orb hm-prod-orb--b" aria-hidden="true" />
            <div className="container">
                <Reveal y={18}>
                    <header className="hm-band-head hm-band-head--compact hm-psuite-head">
                        <p className="hm-who-kicker">Our Products</p>
                        <AccentTitle
                            as="h2"
                            id="hm-products-title"
                            className="hm-products-title"
                            title="Four live products."
                            accent="Clearly built."
                        />
                        <p className="hm-band-lead">
                            Education platforms plus workforce software for staffing and payroll.
                        </p>
                    </header>
                </Reveal>
                <motion.div className="hm-prod-stage" style={{ y: stageY, opacity: stageOpacity }}>
                    <ProductShowcase />
                </motion.div>
                <Reveal delay={0.08} y={10} className="hm-section-footer hm-section-footer--tight">
                    <Link to="/products" className="hm-btn hm-btn-outline">
                        Explore Our Products <ArrowRight size={15} />
                    </Link>
                </Reveal>
            </div>
        </section>
    );
};

const HomeAds = () => {
    const [items, setItems] = useState([]);

    useEffect(() => {
        let live = true;
        request('/api/ads?placement=home')
            .then((res) => { if (live) setItems(res.data || []); })
            .catch(() => {});
        return () => { live = false; };
    }, []);

    if (!items.length) return null;

    return (
        <section className="hm-ads" aria-label="Notices">
            <div className="container">
                {items.map((item) => {
                    const content = (
                        <>
                            <strong>{item.title}</strong>
                            <span>{item.text}</span>
                        </>
                    );
                    return item.href.startsWith('http') ? (
                        <a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer">{content}</a>
                    ) : (
                        <Link key={item.id} to={item.href}>{content}</Link>
                    );
                })}
            </div>
        </section>
    );
};

const Home = () => {
    const pageRef = useRef(null);
    const { scrollYProgress } = useScroll({ target: pageRef, offset: ['start start', 'end end'] });
    const scrollBarWidth = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);

    return (
        <MotionConfig reducedMotion="user">
        <div className="home-page" ref={pageRef}>
            {/* Reading progress bar */}
            <motion.div
                className="hm-reading-progress"
                style={{ width: scrollBarWidth }}
                aria-hidden="true"
            />
            <Helmet>
                <title>KAM Global AI | Empowering Businesses. Connecting Talent. Driving Innovation.</title>
                <meta
                    name="description"
                    content="KAM Global AI is an international technology and business solutions company headquartered in Kuwait, with operations in India. IT & Technology Solutions & Services, Outsourcing Solutions & Services, Digital AI Media & Marketing Solutions, HR Solutions & Services, and EdTech Products & Solutions — one global partner, worldwide delivery."
                />
                <meta
                    name="keywords"
                    content="KAM Global AI, Kuwait technology company, IT Technology Solutions and Services, Outsourcing Solutions and Services, Digital AI Media Marketing Solutions, HR Solutions and Services, EdTech Products and Solutions, digital transformation, India delivery, global partner"
                />
                <link rel="canonical" href="https://kamglobalai.com/" />
                <meta property="og:url" content="https://kamglobalai.com/" />
                <meta property="og:title" content="KAM Global AI | Empowering Businesses. Connecting Talent. Driving Innovation." />
                <meta
                    property="og:description"
                    content="International technology and business solutions from Kuwait and India: IT & Technology Solutions & Services, Outsourcing Solutions & Services, Digital AI Media & Marketing Solutions, HR Solutions & Services, and EdTech Products & Solutions — one global partner, worldwide delivery."
                />
            </Helmet>

            {/* 1. Hero */}
            <HeroShowcase />

            <HomeAds />

            {/* 2. Intro + audience paths */}
            <WhoWeAreSection />

            {/* Company Profile */}
            <section className="hm-company-profile" id="company-profile" aria-labelledby="hm-company-profile-title">
                <div className="container">
                    <Reveal y={18}>
                        <div className="hm-company-profile-panel">
                            <div className="hm-company-profile-copy">
                                <p className="hm-who-kicker">Company Profile</p>
                                <AccentTitle
                                    as="h2"
                                    id="hm-company-profile-title"
                                    title="Know KAM Global"
                                    accent="at a glance"
                                />
                                <p className="hm-band-lead">
                                    {COMPANY_PROFILE.summary}
                                </p>
                                <Link to={COMPANY_PROFILE.path} className="hm-btn hm-btn-primary">
                                    View Company Profile <ArrowRight size={15} aria-hidden="true" />
                                </Link>
                            </div>
                            <div className="hm-company-profile-aside" aria-hidden="true">
                                <span className="hm-company-profile-icon">
                                    <FileText size={28} strokeWidth={1.75} />
                                </span>
                                <strong>{COMPANY_PROFILE.title}</strong>
                                <span>Read online · Download when you need it</span>
                            </div>
                        </div>
                    </Reveal>
                </div>
            </section>

            {/* 3. Industries */}
            <section className="hm-industries" id="industries" aria-labelledby="hm-industries-title">
                <div className="container">
                    <Reveal y={18}>
                        <header className="hm-band-head hm-band-head--compact">
                            <p className="hm-who-kicker">Industries</p>
                            <AccentTitle
                                as="h2"
                                id="hm-industries-title"
                                title="Explore by"
                                accent="Industry"
                            />
                            <p className="hm-band-lead">
                                Technology and support shaped around the workflows that make each sector different.
                            </p>
                            <ul className="hm-industry-names" aria-label="Industries at a glance">
                                {industries.map((item) => (
                                    <li key={item.to}>
                                        <Link to={item.to}>{item.title}</Link>
                                    </li>
                                ))}
                            </ul>
                        </header>
                    </Reveal>
                    <IndustriesCoverflow items={industries} />
                    <Reveal delay={0.08} y={10} className="hm-section-footer hm-section-footer--tight">
                        <Link to="/industries" className="hm-btn hm-btn-outline">
                            Explore Industries <ArrowRight size={15} />
                        </Link>
                    </Reveal>
                </div>
            </section>

            {/* 9. Products */}
            <ProductsSection />

            {/* 10. How we work */}
            <section className="hm-process hm-work-section" id="how-we-work" aria-labelledby="hm-work-title">
                <div className="container">
                    <Reveal y={18}>
                        <header className="hm-band-head hm-band-head--compact">
                            <p className="hm-who-kicker">How We Work</p>
                            <AccentTitle
                                as="h2"
                                id="hm-work-title"
                                className="hm-work-title"
                                title="Clear scope. Collaborative"
                                accent="delivery."
                            />
                            <p className="hm-band-lead">
                                We agree the scope first, then execute with regular reviews.
                            </p>
                        </header>
                    </Reveal>
                    <ProcessJourney />
                    <Reveal delay={0.08} y={10} className="hm-section-footer hm-section-footer--tight">
                        <Link to="/about#approach" className="hm-btn hm-btn-outline">
                            How We Engage <ArrowRight size={15} />
                        </Link>
                    </Reveal>
                </div>
            </section>

            <section className="hm-clients-section" aria-labelledby="hm-clients-title">
                <div className="container">
                    <ClientTrust />
                </div>
            </section>

            {/* Global presence */}
            <section className="hm-presence" id="global-presence">
                <div className="container">
                    <Reveal y={24}>
                        <header className="hm-band-head hm-presence-head">
                            <p className="hm-who-kicker">Global Presence</p>
                            <AccentTitle
                                as="h2"
                                className="hm-presence-title"
                                title="Three hubs. Nine countries. One delivery"
                                accent="standard."
                            />
                            <p className="hm-band-lead">
                                Kuwait holds the group relationship. The same delivery reaches the countries in our network.
                            </p>
                        </header>
                    </Reveal>
                    <PresenceNetwork />
                </div>
            </section>

            {/* Frequently Asked Questions */}
            <section className="hm-faq-section" id="faq" aria-labelledby="hm-faq-title">
                <div className="container">
                    <div className="hm-faq-grid">
                        <div className="hm-faq-aside">
                            <Reveal y={20}>
                                <p className="hm-who-kicker">FAQ</p>
                                <AccentTitle
                                    as="h2"
                                    id="hm-faq-title"
                                    title="Frequently asked questions about"
                                    accent="outsourcing."
                                    breakBeforeAccent
                                />
                                <p className="hm-faq-lead">
                                    Clear answers about our international operating model, services, markets and ISO 27001 security before you engage.
                                </p>

                                <div className="hm-faq-card">
                                    <span className="hm-faq-card-badge">Still have questions?</span>
                                    <h3>Work Smart. Outsource Smarter. Powered by AI.</h3>
                                    <p>Talk to our team about BPO, IT, HR or AI-powered digital marketing tailored to your goals.</p>
                                    <div className="hm-faq-card-actions">
                                        <Link to="/contact" className="hm-faq-btn-primary">
                                            Book a free consultation
                                            <ArrowRight size={15} aria-hidden="true" />
                                        </Link>
                                        <Link to="/faq" className="hm-faq-btn-link">
                                            Browse all 41 FAQs
                                            <ArrowRight size={14} aria-hidden="true" />
                                        </Link>
                                    </div>
                                </div>
                            </Reveal>
                        </div>

                        <div className="hm-faq-list">
                            <Faq items={HOME_FAQS} defaultOpenFirst />
                        </div>
                    </div>
                </div>
            </section>
        </div>
        </MotionConfig>
    );
};

export default Home;
