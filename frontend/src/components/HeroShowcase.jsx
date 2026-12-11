import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AnimatePresence,
    motion,
    useReducedMotion,
    useScroll,
    useTransform,
} from 'framer-motion';
import {
    ArrowRight,
    ArrowUpRight,
    BookOpen,
    Clapperboard,
    Code2,
    Headset,
    UserSearch,
} from 'lucide-react';
import { fadeUpItem, staggerParent, VIEWPORT } from './motion/motionPresets';
import { serviceDivisions } from '../data/serviceCatalog';
import './HeroShowcase.css';

const EASE = [0.16, 1, 0.3, 1];

const panelServices = (division) => {
    if (!division) return [];
    const featured = division.services.filter((service) => service.featured);
    if (featured.length >= 4) return featured.slice(0, 5);
    return division.services.slice(0, 5);
};

const DIVISION_META = [
    {
        id: 'it-technology',
        title: 'IT & Technology',
        kind: 'Build & run systems',
        icon: Code2,
        src: '/images/hero-generated/hx-svc-it-light-v7.jpg',
        alt: 'Bright isometric glass tech towers and soft peach circuit pathways on a light sky',
    },
    {
        id: 'ai-media-creative',
        title: 'Digital AI Media & Marketing',
        kind: 'Brand, video & content',
        icon: Clapperboard,
        src: '/images/hero-generated/hx-svc-media-home-v10.jpg',
        alt: 'AI media studio with camera, film, microphone, editing tools and glowing content workflow',
    },
    {
        id: 'business-outsourcing',
        title: 'Outsourcing',
        kind: 'Support & back office',
        icon: Headset,
        src: '/images/hero-generated/hx-svc-outsourcing-light-v8.jpg',
        alt: 'Airy top-down workflow orbit of pastel cards around a soft peach core',
    },
    {
        id: 'hr-solutions',
        title: 'HR Solutions',
        kind: 'Hire, staff & payroll',
        icon: UserSearch,
        src: '/images/hero-generated/hx-svc-hr-light-v7.jpg',
        alt: 'Airy abstract workforce network of peach and navy figures around a central platform',
    },
    {
        id: 'edtech',
        title: 'EdTech',
        kind: 'Learning platforms',
        icon: BookOpen,
        src: '/images/hero-generated/hx-svc-edtech-light-v7.jpg',
        alt: 'Bright isometric books and soft-orange knowledge pathways around a learning portal',
    },
];

const DIVISIONS = DIVISION_META.map((meta) => {
    const division = serviceDivisions.find((d) => d.id === meta.id);
    return {
        ...meta,
        to: division?.route || `/services/${meta.id}`,
        viewAllLabel: division?.viewAllLabel || 'View all',
        viewAllRoute: division?.viewAllRoute || `/services/${meta.id}`,
        services: panelServices(division),
    };
});

const entrance = (reduced, delay) => (
    reduced
        ? {}
        : {
            initial: { opacity: 0, y: 14 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.48, delay, ease: EASE },
        }
);

const TITLE_LINES = [
    {
        key: 'smarter',
        words: [
            { text: 'Building' },
            { text: 'Smarter' },
            { text: 'Businesses' },
        ],
    },
    {
        key: 'through',
        words: [
            { text: 'Through' },
            { text: 'Technology,', accent: true },
            { text: 'AI', accent: true },
            { text: '&', accent: true },
            { text: 'People.', accent: true },
        ],
    },
];

const titleParent = (reduced) => (
    reduced
        ? {}
        : {
            initial: 'hidden',
            animate: 'show',
            variants: {
                hidden: {},
                show: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } },
            },
        }
);

const titleLine = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07 } },
};

const titleWord = {
    hidden: { y: '118%', opacity: 0, rotate: 1.2, filter: 'blur(8px)' },
    show: {
        y: '0%',
        opacity: 1,
        rotate: 0,
        filter: 'blur(0px)',
        transition: { duration: 0.78, ease: EASE },
    },
};

const SUBHEAD_PHRASES = [
    'Build with technology.',
    'Scale with talent.',
    'Deliver with one partner.',
];

const HERO_TRUST = [
    'ISO/IEC 27001:2022 Certified',
    '3 Global Hubs · 9 Countries',
    '5 Integrated Service Divisions',
];

const HeroShowcase = () => {
    const reduced = useReducedMotion();
    const sectionRef = useRef(null);
    const [activeId, setActiveId] = useState(DIVISIONS[0]?.id);
    const active = DIVISIONS.find((item) => item.id === activeId) || DIVISIONS[0];
    const ActiveIcon = active?.icon || Code2;

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ['start start', 'end start'],
    });
    const stageY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 60]);
    const stageScale = useTransform(scrollYProgress, [0, 1], [1, reduced ? 1 : 1.06]);
    const contentY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 18]);
    const contentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, reduced ? 1 : 0.7]);

    return (
        <section ref={sectionRef} className="hx hx--cinematic" aria-labelledby="hx-title">
            <div className="hx-stage">
                <div className="hx-stage-bg" aria-hidden="true">
                    {!reduced && (
                        <svg className="hx-stage-trails" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                            <defs>
                                <linearGradient id="hxTrailOrange" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="rgba(247,147,26,0)" />
                                    <stop offset="50%" stopColor="rgba(247,147,26,0.55)" />
                                    <stop offset="100%" stopColor="rgba(255,200,120,0)" />
                                </linearGradient>
                            </defs>
                            <path
                                className="hx-trail"
                                d="M720 780 C 920 640, 1100 520, 1520 380"
                                fill="none"
                                stroke="url(#hxTrailOrange)"
                                strokeWidth="1.6"
                            />
                        </svg>
                    )}
                </div>

                <div className="container hx-stage-inner">
                    <motion.div className="hx-content" style={{ y: contentY, opacity: contentOpacity }}>
                        <motion.p
                            className="hx-eyebrow"
                            initial={reduced ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
                        >
                            <motion.span
                                className="hx-eyebrow-rule"
                                aria-hidden="true"
                                initial={reduced ? false : { scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 0.55, delay: 0.2, ease: EASE }}
                                style={{ transformOrigin: 'left center' }}
                            />
                            Global Business Solutions
                        </motion.p>

                        <motion.h1
                            id="hx-title"
                            className="hx-title"
                            {...titleParent(reduced)}
                        >
                            {TITLE_LINES.map((line) => (
                                <motion.span
                                    key={line.key}
                                    className="hx-title-line"
                                    variants={reduced ? undefined : titleLine}
                                >
                                    {line.words.map((word, wi) => (
                                        <span key={`${line.key}-${wi}`} className="hx-title-mask">
                                            <motion.span
                                                className={word.accent ? 'hx-title-accent' : undefined}
                                                variants={reduced ? undefined : titleWord}
                                            >
                                                {word.text}
                                            </motion.span>
                                        </span>
                                    ))}
                                </motion.span>
                            ))}
                        </motion.h1>

                        <motion.p
                            className="hx-subhead"
                            initial={reduced ? false : 'hidden'}
                            animate="show"
                            variants={{
                                hidden: {},
                                show: {
                                    transition: { staggerChildren: 0.08, delayChildren: 0.35 },
                                },
                            }}
                        >
                            {SUBHEAD_PHRASES.map((phrase) => (
                                <motion.span
                                    key={phrase}
                                    className="hx-subhead-phrase"
                                    variants={
                                        reduced
                                            ? undefined
                                            : {
                                                hidden: { opacity: 0, y: 12 },
                                                show: {
                                                    opacity: 1,
                                                    y: 0,
                                                    transition: { duration: 0.4, ease: EASE },
                                                },
                                            }
                                    }
                                >
                                    {phrase}
                                </motion.span>
                            ))}
                        </motion.p>

                        <motion.div className="hx-description" {...entrance(reduced, 0.48)}>
                            <p>
                                We help businesses transform, scale and operate better through intelligent
                                technology, AI-powered solutions, digital products, workforce services and
                                business operations — connecting global vision with reliable execution.
                            </p>
                        </motion.div>

                        <motion.div
                            className="hx-actions"
                            initial={reduced ? false : 'hidden'}
                            animate="show"
                            variants={{
                                hidden: {},
                                show: {
                                    transition: { staggerChildren: 0.08, delayChildren: 0.58 },
                                },
                            }}
                        >
                            <motion.div
                                variants={
                                    reduced
                                        ? undefined
                                        : {
                                            hidden: { opacity: 0, y: 14 },
                                            show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
                                        }
                                }
                            >
                                <Link to="/services" className="hx-btn hx-btn--primary">
                                    Explore Our Solutions
                                    <ArrowRight className="hx-btn-arrow" size={16} strokeWidth={2.2} aria-hidden="true" />
                                </Link>
                            </motion.div>
                            <motion.div
                                variants={
                                    reduced
                                        ? undefined
                                        : {
                                            hidden: { opacity: 0, y: 14 },
                                            show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
                                        }
                                }
                            >
                                <Link to="/contact" className="hx-btn hx-btn--secondary">
                                    Talk to Our Team
                                </Link>
                            </motion.div>
                        </motion.div>

                        <motion.ul className="hx-trust" aria-label="Key credentials" {...entrance(reduced, 0.72)}>
                            {HERO_TRUST.map((item) => (
                                <li key={item} className="hx-trust-item">
                                    <span className="hx-trust-dot" aria-hidden="true" />
                                    {item}
                                </li>
                            ))}
                        </motion.ul>
                    </motion.div>

                    <motion.div
                        className="hx-visual"
                        style={{ y: stageY }}
                        {...entrance(reduced, 0.22)}
                    >
                        <div className="hx-visual-frame">
                            <motion.img
                                className="hx-stage-photo"
                                style={{ scale: stageScale }}
                                src="/images/hero-generated/hx-hero-people.jpg?v=1"
                                alt="KAM Global AI multidisciplinary team collaborating on technology and business solutions"
                                width={1280}
                                height={720}
                                loading="eager"
                                fetchPriority="high"
                                decoding="async"
                            />
                            <div className="hx-visual-vignette" aria-hidden="true" />
                        </div>
                    </motion.div>
                </div>
            </div>

            <div className="container hx-shell">
                <div className="hx-division-board">
                    <motion.nav
                        className="hx-divisions"
                        aria-label="Service divisions"
                        variants={staggerParent(0.07, 0.08)}
                        initial={reduced ? false : 'hidden'}
                        whileInView="show"
                        viewport={VIEWPORT}
                    >
                        {DIVISIONS.map((item) => {
                            const Icon = item.icon;
                            const selected = item.id === active?.id;
                            return (
                                <motion.div key={item.to} variants={fadeUpItem}>
                                    <Link
                                        to={item.to}
                                        className={`hx-division${selected ? ' is-active' : ''}`}
                                        onMouseEnter={() => setActiveId(item.id)}
                                        onFocus={() => setActiveId(item.id)}
                                        aria-describedby="hx-division-preview"
                                    >
                                        <img
                                            className="hx-division-photo"
                                            src={item.src}
                                            alt={item.alt}
                                            width={640}
                                            height={480}
                                            loading="lazy"
                                            decoding="async"
                                        />
                                        <span className="hx-division-shade" aria-hidden="true" />
                                        <span className="hx-division-body">
                                            <span className="hx-division-icon" aria-hidden="true">
                                                <Icon size={16} strokeWidth={2.2} />
                                            </span>
                                            <span className="hx-division-text">
                                                <span className="hx-division-title">{item.title}</span>
                                                <span className="hx-division-kind">{item.kind}</span>
                                            </span>
                                            <ArrowUpRight className="hx-division-arrow" size={16} strokeWidth={2.2} aria-hidden="true" />
                                        </span>
                                    </Link>
                                </motion.div>
                            );
                        })}
                    </motion.nav>

                    {active && (
                        <div
                            id="hx-division-preview"
                            className="hx-division-preview"
                            aria-live="polite"
                        >
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={active.id}
                                    className="hx-division-preview-inner"
                                    initial={reduced ? false : { opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={reduced ? undefined : { opacity: 0, y: -6 }}
                                    transition={{ duration: 0.28, ease: EASE }}
                                >
                                    <div className="hx-division-preview-head">
                                        <div className="hx-division-preview-copy">
                                            <span className="hx-division-preview-eyebrow">Services in this division</span>
                                            <h3>{active.title}</h3>
                                        </div>
                                        <Link to={active.viewAllRoute} className="hx-division-all">
                                            {active.viewAllLabel}
                                            <ArrowRight size={14} aria-hidden="true" />
                                        </Link>
                                    </div>

                                    <ul className="hx-division-list">
                                        {active.services.map((service, index) => {
                                            const ServiceIcon = service.icon || ActiveIcon;
                                            return (
                                                <li key={service.id}>
                                                    <Link to={service.route} className="hx-division-service">
                                                        <span className="hx-division-service-top">
                                                            <span className="hx-division-service-icon" aria-hidden="true">
                                                                <ServiceIcon size={16} strokeWidth={2} />
                                                            </span>
                                                            <span className="hx-division-service-index" aria-hidden="true">
                                                                {String(index + 1).padStart(2, '0')}
                                                            </span>
                                                        </span>
                                                        <span className="hx-division-service-text">
                                                            <strong>
                                                                {service.title}
                                                                {service.badge && (
                                                                    <em className="hx-division-badge">{service.badge}</em>
                                                                )}
                                                            </strong>
                                                        </span>
                                                        <ArrowUpRight size={14} className="hx-division-service-go" aria-hidden="true" />
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};

export default HeroShowcase;
