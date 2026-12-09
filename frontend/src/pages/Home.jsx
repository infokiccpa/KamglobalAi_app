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
    Shield,
    GraduationCap,
    BookOpen,
    Brain,
    Building2,
    Layers,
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
    Clapperboard,
    RefreshCw,
    BarChart3,
    Clock,
} from 'lucide-react';
import HeroShowcase from '../components/HeroShowcase';
import IndustriesCoverflow from '../components/IndustriesCoverflow';
import Flag from '../components/Flag';
import { networkCountries } from '../data/countries';
import { OFFICE_SCHEDULES, localTime, useNow } from '../lib/officeHours';
import { Reveal } from '../components/motion/Reveal';
import { AccentTitle } from '../components/page/PageKit';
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
    },
    {
        theme: 'edu',
        badge: 'Live',
        title: 'EduAiTutors',
        tag: 'NEET & JEE Coaching',
        desc: 'Live coaching with AI mocks, mentorship and GCC-friendly batches.',
        to: '/products/eduaitutors',
        icon: BookOpen,
    },
    {
        theme: 'lms',
        badge: 'Live',
        title: 'AI-Powered LMS',
        tag: 'Pre-KG to Grade 12',
        desc: 'Adaptive learning with multi-role access and clear progress analytics.',
        to: '/products/ai-powered-lms',
        icon: Brain,
    },
    {
        theme: 'hr',
        badge: 'Live',
        title: 'Kam Global HR',
        tag: 'Staffing · Payroll · HRMS',
        desc: 'Recruitment, staffing and payroll with HRMS and ATS visibility.',
        to: '/products/kam-global-hr',
        icon: Users,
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

const advantages = [
    { icon: Briefcase, title: 'One accountable partner', desc: 'Technology, AI media, operations and HR coordinated through one team.' },
    { icon: Shield, title: 'KAM Group backing', desc: 'Enterprise stability and Gulf regional trust from Kuwait.' },
    { icon: Code2, title: 'India engineering talent', desc: 'Software, cloud, AI and data delivery from Bengaluru.' },
    { icon: Headset, title: 'Philippines operations', desc: 'Customer experience, sales support and back-office capacity.' },
    { icon: UserSearch, title: 'HR & workforce reach', desc: 'Recruitment, staffing and payroll across India and the GCC.' },
    { icon: Layers, title: 'Consult, build and run', desc: 'Consulting, build, staffing and operations — multi-hub execution.' },
];

const whyLines = [
    { icon: Code2, label: 'IT & Technology', to: '/services/it-technology' },
    { icon: Clapperboard, label: 'AI Media & Creative', to: '/services/ai-media-creative' },
    { icon: Headset, label: 'Outsourcing Solutions', to: '/services/business-outsourcing' },
    { icon: UserSearch, label: 'HR Solutions', to: '/services/hr-solutions' },
    { icon: GraduationCap, label: 'EdTech', to: '/services/edtech' },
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
                        <img src="/logo.png?v=7" alt="" width="558" height="320" loading="lazy" />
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

const ProcessJourney = () => (
    <div className="hm-work">
        <motion.ol className="hm-work-steps" {...gridMotion(0.07, 0.05)}>
            {processSteps.map((step, index) => {
                const Icon = step.icon;
                return (
                    <motion.li
                        key={step.title}
                        className="hm-work-step"
                        variants={fadeUpItem}
                    >
                        <span className="hm-work-step-head">
                            <span className="hm-work-step-icon" aria-hidden="true">
                                <Icon size={17} strokeWidth={2} />
                            </span>
                            <span className="hm-work-step-index" aria-hidden="true">
                                {String(index + 1).padStart(2, '0')}
                            </span>
                        </span>
                        <h3>{step.title}</h3>
                        <p>{step.desc}</p>
                        <span className="hm-work-step-out">{step.outcome}</span>
                    </motion.li>
                );
            })}
        </motion.ol>
        <ul className="hm-work-promises">
            {processPromises.map((item) => {
                const Icon = item.icon;
                return (
                    <li key={item.text}>
                        <Icon size={16} aria-hidden="true" />
                        {item.text}
                    </li>
                );
            })}
        </ul>
    </div>
);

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

const ProductShowcase = () => (
    <motion.ul className="hm-prod-grid" {...gridMotion(0.08, 0.06)}>
        {products.map((product) => {
            const Icon = product.icon;
            return (
                <motion.li key={product.title} variants={fadeUpItem}>
                    <Link
                        to={product.to}
                        className={`hm-prod-card hm-prod-card--${product.theme}`}
                    >
                        <span className="hm-prod-top">
                            <span className="hm-prod-icon" aria-hidden="true">
                                <Icon size={18} strokeWidth={2} />
                            </span>
                            <span className="hm-prod-live">{product.badge}</span>
                        </span>
                        <div className="hm-prod-body">
                            <h3>{product.title}</h3>
                            <span className="hm-prod-tag">{product.tag}</span>
                            <p>{product.desc}</p>
                        </div>
                        <span className="hm-prod-link">
                            View product <ArrowRight size={14} aria-hidden="true" />
                        </span>
                    </Link>
                </motion.li>
            );
        })}
    </motion.ul>
);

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
                    content="KAM Global Partner Co. is an international technology and business solutions company headquartered in Kuwait, with operations in India. IT & Technology Solutions and Services, AI Media & Creative Solutions, Outsourcing Solutions, HR Solutions, and EdTech Products & Solutions — one global partner, worldwide delivery."
                />
                <meta
                    name="keywords"
                    content="KAM Global AI, KAM Global Partner, Kuwait technology company, IT Technology Solutions and Services, AI Media Creative Solutions, Outsourcing Solutions, HR Solutions, EdTech Products Solutions, digital transformation, India delivery, global partner"
                />
                <link rel="canonical" href="https://kamglobalai.com/" />
                <meta property="og:url" content="https://kamglobalai.com/" />
                <meta property="og:title" content="KAM Global AI | Empowering Businesses. Connecting Talent. Driving Innovation." />
                <meta
                    property="og:description"
                    content="International technology and business solutions from Kuwait and India: IT & Technology, AI Media & Creative, Outsourcing, HR, and EdTech — one global partner, worldwide delivery."
                />
            </Helmet>

            {/* 1. Hero */}
            <HeroShowcase />

            <HomeAds />

            {/* 2. Intro + audience paths */}
            <WhoWeAreSection />

            {/* 3. Industries */}
            <section className="hm-industries" id="industries" aria-labelledby="hm-industries-title">
                <div className="container">
                    <Reveal y={18}>
                        <header className="hm-band-head hm-band-head--compact">
                            <p className="hm-who-kicker">Industries</p>
                            <AccentTitle
                                as="h2"
                                id="hm-industries-title"
                                title="Built for different"
                                accent="industries"
                            />
                            <p className="hm-band-lead">
                                Technology and support shaped around the workflows that make each sector different.
                            </p>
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
            <section className="hm-products hm-prod-section" id="products" aria-labelledby="hm-products-title">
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
                    <ProductShowcase />
                    <Reveal delay={0.08} y={10} className="hm-section-footer hm-section-footer--tight">
                        <Link to="/products" className="hm-btn hm-btn-outline">
                            Explore Our Products <ArrowRight size={15} />
                        </Link>
                    </Reveal>
                </div>
            </section>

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

            {/* 11. Why */}
            <section className="hm-why" id="why-us" aria-labelledby="hm-why-title">
                <div className="container">
                    <Reveal y={18}>
                        <header className="hm-band-head hm-band-head--compact hm-wy-head">
                            <p className="hm-who-kicker">Why KAM Global AI</p>
                            <AccentTitle
                                as="h2"
                                id="hm-why-title"
                                className="hm-why-title"
                                title="Global capability. Local trust."
                                accent="Proven delivery."
                            />
                            <p className="hm-band-lead">
                                One accountable partner across technology, AI media, operations and HR —
                                regional trust with cost-efficient delivery.
                            </p>
                        </header>
                    </Reveal>

                    <div className="hm-wy">
                        <Reveal className="hm-wy-visual" y={16}>
                            <figure className="hm-wy-photo">
                                <img
                                    src="/office_team_collab.webp"
                                    alt="KAM Global AI consultants reviewing a client delivery plan"
                                    loading="lazy"
                                    width="1024"
                                    height="1024"
                                />
                                <figcaption className="hm-wy-badge">
                                    <span className="hm-wy-badge-icon" aria-hidden="true">
                                        <Handshake size={16} />
                                    </span>
                                    <span>
                                        <strong>One accountable partner</strong>
                                        <small>Across five divisions</small>
                                    </span>
                                </figcaption>
                            </figure>
                        </Reveal>

                        <div className="hm-wy-content">
                            <motion.ul className="hm-wy-grid" {...gridMotion(0.06, 0.05)}>
                                {advantages.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <motion.li key={item.title} className="hm-wy-card" variants={fadeUpItem}>
                                            <span className="hm-wy-icon" aria-hidden="true">
                                                <Icon size={17} strokeWidth={2} />
                                            </span>
                                            <h3>{item.title}</h3>
                                            <p>{item.desc}</p>
                                        </motion.li>
                                    );
                                })}
                            </motion.ul>

                            <nav className="hm-wy-lines" aria-label="Service lines">
                                {whyLines.map((line) => {
                                    const Icon = line.icon;
                                    return (
                                        <Link key={line.to} to={line.to} className="hm-wy-line">
                                            <Icon size={14} aria-hidden="true" />
                                            {line.label}
                                            <ArrowUpRight size={13} aria-hidden="true" className="hm-wy-line-arrow" />
                                        </Link>
                                    );
                                })}
                            </nav>

                            <Reveal delay={0.08} y={10} className="hm-why-actions">
                                <Link to="/about#why-us" className="hm-btn hm-btn-primary">
                                    Why KAM Global AI <ArrowRight size={15} />
                                </Link>
                                <Link to="/contact" className="hm-why-talk">
                                    Talk to our team <ArrowUpRight size={15} />
                                </Link>
                            </Reveal>
                        </div>
                    </div>
                    <ClientTrust />
                </div>
            </section>

            {/* 12. Global presence */}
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
        </div>
        </MotionConfig>
    );
};

export default Home;
