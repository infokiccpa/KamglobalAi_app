import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
    ArrowUpRight,
    BookOpen,
    CalendarCheck,
    Clapperboard,
    Code2,
    Headset,
    Layers,
    UserSearch,
} from 'lucide-react';
import HeroButton from './hero/HeroButton';
import { fadeUpItem, staggerParent, VIEWPORT } from './motion/motionPresets';
import './HeroShowcase.css';

const EASE = [0.16, 1, 0.3, 1];

const DIVISIONS = [
    {
        title: 'IT & Technology',
        to: '/services/it-technology',
        icon: Code2,
        src: '/images/hero-generated/hx-svc-it.jpg',
        alt: 'Engineer working at dual monitors on software and cloud systems',
    },
    {
        title: 'AI Media & Creative',
        to: '/services/ai-media-creative',
        icon: Clapperboard,
        src: '/images/hero-generated/hx-svc-media.jpg',
        alt: 'Creative studio desk with cinematic editing monitors',
    },
    {
        title: 'Outsourcing Solutions',
        to: '/services/business-outsourcing',
        icon: Headset,
        src: '/images/hero-generated/hx-svc-outsourcing.jpg',
        alt: 'Operations specialist with headset supporting global delivery',
    },
    {
        title: 'HR Solutions',
        to: '/services/hr-solutions',
        icon: UserSearch,
        src: '/images/hero-generated/hx-svc-hr.jpg',
        alt: 'Wooden talent blocks representing recruitment and workforce building',
    },
    {
        title: 'EdTech Products',
        to: '/services/edtech',
        icon: BookOpen,
        src: '/images/hero-generated/hx-svc-edtech.jpg',
        alt: 'Student learning online with headphones and a laptop',
    },
];

const entrance = (reduced, delay) => (
    reduced
        ? {}
        : {
            initial: { opacity: 0, y: 14 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.48, delay, ease: EASE },
        }
);

const HeroShowcase = () => {
    const reduced = useReducedMotion();

    return (
        <section className="hx" aria-labelledby="hx-title">
            <div className="container hx-shell">
                <div className="hx-grid">
                    <div className="hx-content">
                        <motion.p className="hx-eyebrow" {...entrance(reduced, 0.04)}>
                            <span className="hx-eyebrow-rule" aria-hidden="true" />
                            <span>KAM Global AI · Kuwait · India · Global Delivery</span>
                        </motion.p>

                        <motion.h1 id="hx-title" className="hx-title" {...entrance(reduced, 0.1)}>
                            <span>Empowering Businesses.</span>
                            <span>
                                Connecting Talent. <em className="hx-title-accent">Driving Innovation.</em>
                            </span>
                        </motion.h1>

                        <motion.p className="hx-subhead" {...entrance(reduced, 0.16)}>
                            One Global Partner. Multiple Solutions. Worldwide Delivery.
                        </motion.p>

                        <motion.div className="hx-description" {...entrance(reduced, 0.22)}>
                            <p>
                                An international technology and business solutions company headquartered in Kuwait,
                                with operations in India and a growing global delivery network — empowering businesses
                                through IT &amp; Technology, AI Media &amp; Creative, Outsourcing, HR Solutions and EdTech.
                            </p>
                        </motion.div>

                        <motion.div className="hx-actions" {...entrance(reduced, 0.28)}>
                            <HeroButton to="/services" variant="primary" icon={Layers}>
                                Explore Our Solutions
                            </HeroButton>
                            <HeroButton to="/contact" variant="secondary" icon={CalendarCheck}>
                                Connect With Us
                            </HeroButton>
                        </motion.div>
                    </div>

                    <motion.div className="hx-visual" {...entrance(reduced, 0.18)}>
                        <Link to="/about" className="hx-card hx-card--primary">
                            <img
                                src="/images/hero-generated/hx-main.jpg"
                                alt="KAM Global AI leadership and delivery teams collaborating across Kuwait, India and global hubs"
                                width={1600}
                                height={900}
                                loading="eager"
                                fetchPriority="high"
                                decoding="async"
                            />
                            <div className="hx-card-overlay" aria-hidden="true" />
                            <div className="hx-card-caption">
                                <div className="hx-card-copy">
                                    <span className="hx-card-tag">Global Delivery Network</span>
                                    <strong className="hx-card-title">One Global Partner. Worldwide Delivery.</strong>
                                    <small className="hx-card-sub">
                                        Kuwait headquarters with operations in India and a growing global network.
                                    </small>
                                </div>
                                <span className="hx-card-link" aria-hidden="true">
                                    <ArrowUpRight size={15} strokeWidth={2} />
                                </span>
                            </div>
                        </Link>
                    </motion.div>
                </div>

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
                        return (
                            <motion.div key={item.to} variants={fadeUpItem}>
                                <Link to={item.to} className="hx-division">
                                    <span className="hx-division-media">
                                        <img src={item.src} alt={item.alt} width={640} height={480} loading="lazy" decoding="async" />
                                    </span>
                                    <span className="hx-division-meta">
                                        <span className="hx-division-icon" aria-hidden="true">
                                            <Icon size={15} strokeWidth={2.2} />
                                        </span>
                                        <span className="hx-division-title">{item.title}</span>
                                        <ArrowUpRight className="hx-division-arrow" size={14} strokeWidth={2.2} aria-hidden="true" />
                                    </span>
                                </Link>
                            </motion.div>
                        );
                    })}
                </motion.nav>
            </div>
        </section>
    );
};

export default HeroShowcase;
