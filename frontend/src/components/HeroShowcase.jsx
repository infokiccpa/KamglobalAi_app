import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
        src: '/images/hero-generated/hx-svc-it.jpg?v=3',
        alt: 'Engineer working on software and network systems at a desk',
    },
    {
        id: 'ai-media-creative',
        title: 'AI Media',
        kind: 'Brand, video & content',
        icon: Clapperboard,
        src: '/images/hero-generated/hx-svc-media.jpg?v=3',
        alt: 'Creative professional reviewing visual assets on a design monitor',
    },
    {
        id: 'business-outsourcing',
        title: 'Outsourcing',
        kind: 'Support & back office',
        icon: Headset,
        src: '/images/hero-generated/hx-svc-outsourcing.jpg?v=3',
        alt: 'Customer support team working with headsets in a delivery centre',
    },
    {
        id: 'hr-solutions',
        title: 'HR Solutions',
        kind: 'Hire, staff & payroll',
        icon: UserSearch,
        src: '/images/hero-generated/hx-svc-hr.jpg?v=3',
        alt: 'HR interview and hiring conversation in a modern office',
    },
    {
        id: 'edtech',
        title: 'EdTech',
        kind: 'Learning platforms',
        icon: BookOpen,
        src: '/images/hero-generated/hx-svc-edtech.jpg?v=3',
        alt: 'Teacher and students using tablets for digital learning in a classroom',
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
        key: 'biz',
        words: [
            { text: 'Empowering' },
            { text: 'Businesses.' },
        ],
    },
    {
        key: 'talent',
        words: [
            { text: 'Connecting' },
            { text: 'Talent.' },
            { text: 'Driving', accent: true },
            { text: 'Innovation.', accent: true },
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
                show: { transition: { staggerChildren: 0.16, delayChildren: 0.08 } },
            },
        }
);

const titleLine = {
    hidden: {},
    show: { transition: { staggerChildren: 0.05 } },
};

const titleWord = {
    hidden: { y: '110%', opacity: 0, filter: 'blur(6px)' },
    show: {
        y: '0%',
        opacity: 1,
        filter: 'blur(0px)',
        transition: { duration: 0.72, ease: EASE },
    },
};

const HeroShowcase = () => {
    const reduced = useReducedMotion();
    const [activeId, setActiveId] = useState(DIVISIONS[0]?.id);
    const active = DIVISIONS.find((item) => item.id === activeId) || DIVISIONS[0];
    const ActiveIcon = active?.icon || Code2;

    return (
        <section className="hx" aria-labelledby="hx-title">
            <div className="container hx-shell">
                <div className="hx-grid">
                    <div className="hx-content">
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

                        <motion.p className="hx-subhead" {...entrance(reduced, 0.42)}>
                            One Global Partner. Multiple Solutions. Worldwide Delivery.
                        </motion.p>

                        <motion.div className="hx-description" {...entrance(reduced, 0.5)}>
                            <p>
                                A global solutions partner headquartered in Kuwait, with India as our
                                delivery engine. Technology, media, outsourcing, HR and EdTech under one
                                team.
                            </p>
                        </motion.div>
                    </div>

                    <motion.div className="hx-visual" {...entrance(reduced, 0.18)}>
                        <Link to="/about" className="hx-card hx-card--primary">
                            <img
                                src="/images/hero-generated/hx-main-collab.jpg"
                                alt="Professional team collaborating in a bright modern office"
                                width={1600}
                                height={900}
                                loading="eager"
                                fetchPriority="high"
                                decoding="async"
                            />
                            <div className="hx-card-overlay" aria-hidden="true" />
                            <div className="hx-card-caption">
                                <div className="hx-card-copy">
                                    <strong className="hx-card-title">One partner. Worldwide delivery.</strong>
                                </div>
                                <span className="hx-card-link" aria-hidden="true">
                                    <ArrowUpRight size={15} strokeWidth={2} />
                                </span>
                            </div>
                        </Link>
                    </motion.div>
                </div>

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
                                                <Icon size={15} strokeWidth={2.2} />
                                            </span>
                                            <span className="hx-division-text">
                                                <span className="hx-division-title">{item.title}</span>
                                                <span className="hx-division-kind">{item.kind}</span>
                                            </span>
                                            <ArrowUpRight className="hx-division-arrow" size={15} strokeWidth={2.2} aria-hidden="true" />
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
                                        {active.services.map((service) => {
                                            const ServiceIcon = service.icon || ActiveIcon;
                                            return (
                                                <li key={service.id}>
                                                    <Link to={service.route} className="hx-division-service">
                                                        <span className="hx-division-service-icon" aria-hidden="true">
                                                            <ServiceIcon size={15} strokeWidth={1.9} />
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
