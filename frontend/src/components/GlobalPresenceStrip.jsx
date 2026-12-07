import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Building2, Code2, Headset, MapPinned } from 'lucide-react';
import Flag from './Flag';
import { networkCountries } from '../data/countries';
import { EASE_OUT, VIEWPORT, fadeUpItem, staggerParent } from './motion/motionPresets';
import './GlobalPresenceStrip.css';

const HUB_META = {
    KW: { icon: Building2, accent: 'kuwait' },
    IN: { icon: Code2, accent: 'india' },
    PH: { icon: Headset, accent: 'philippines' },
};

const coreHubs = ['KW', 'IN', 'PH']
    .map((code) => {
        const country = networkCountries.find((c) => c.code === code);
        if (!country) return null;
        return { ...country, ...HUB_META[code] };
    })
    .filter(Boolean);

const partnerMarkets = networkCountries.filter((c) => c.type === 'partner');

const STATS = [
    { value: String(coreHubs.length), label: 'Core hubs' },
    { value: String(partnerMarkets.length), label: 'Partner markets' },
    { value: String(networkCountries.length), label: 'Countries connected' },
];

const gridMotion = (stagger = 0.08, delay = 0) => ({
    variants: staggerParent(stagger, delay),
    initial: 'hidden',
    whileInView: 'show',
    viewport: VIEWPORT,
});

/** Below-hero trust and verified global network strip. */
const GlobalPresenceStrip = () => {
    const reduced = useReducedMotion();

    return (
        <section className="gps" aria-labelledby="gps-heading">
            <div className="container gps-inner">
                <header className="gps-head">
                    <motion.div
                        className="gps-title-wrap"
                        initial={reduced ? false : { opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={VIEWPORT}
                        transition={{ duration: 0.7, ease: EASE_OUT }}
                    >
                        <span className="gps-kicker">
                            <MapPinned size={13} strokeWidth={2.4} aria-hidden="true" />
                            Global Presence
                        </span>
                        <h2 id="gps-heading" className="gps-title">
                            Connected Across Markets.
                            <span> Delivering Worldwide.</span>
                        </h2>
                        <p className="gps-lead">
                            Kuwait relationships, India technology delivery, and Philippines operations — extended through
                            partner markets across Asia and Africa.
                        </p>
                    </motion.div>

                    <motion.div
                        className="gps-side"
                        initial={reduced ? false : { opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={VIEWPORT}
                        transition={{ duration: 0.65, delay: 0.1, ease: EASE_OUT }}
                    >
                        <motion.ul className="gps-stats" aria-label="Network summary" {...gridMotion(0.08, 0.12)}>
                            {STATS.map((stat) => (
                                <motion.li key={stat.label} variants={fadeUpItem}>
                                    <strong>{stat.value}</strong>
                                    <span>{stat.label}</span>
                                </motion.li>
                            ))}
                        </motion.ul>
                        <a href="#global-presence" className="gps-cta">
                            <span>Explore Our Global Network</span>
                            <ArrowRight size={15} strokeWidth={2.25} aria-hidden="true" />
                        </a>
                    </motion.div>
                </header>

                <motion.div
                    className="gps-panel"
                    initial={reduced ? false : { opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={VIEWPORT}
                    transition={{ duration: 0.75, delay: 0.08, ease: EASE_OUT }}
                >
                    <div className="gps-group gps-group--hubs">
                        <div className="gps-group-head">
                            <span className="gps-group-label">Core Backing &amp; Delivery</span>
                            <span className="gps-group-count">{coreHubs.length} hubs</span>
                        </div>
                        <motion.ul className="gps-hubs" {...gridMotion(0.1, 0.1)}>
                            {coreHubs.map((country) => {
                                const Icon = country.icon;
                                return (
                                    <motion.li
                                        key={country.code}
                                        className={`gps-hub gps-hub--${country.accent}`}
                                        variants={fadeUpItem}
                                    >
                                        <span className="gps-hub-top">
                                            <span className="gps-flag-wrap" aria-hidden="true">
                                                <Flag code={country.code} />
                                            </span>
                                            <span className="gps-hub-icon" aria-hidden="true">
                                                <Icon size={15} strokeWidth={2.2} />
                                            </span>
                                        </span>
                                        <strong className="gps-hub-name">{country.name}</strong>
                                        <span className="gps-hub-role">{country.role}</span>
                                    </motion.li>
                                );
                            })}
                        </motion.ul>
                    </div>

                    <div className="gps-group gps-group--partners">
                        <div className="gps-group-head">
                            <span className="gps-group-label">Partner &amp; Service Markets</span>
                            <span className="gps-group-count">{partnerMarkets.length} markets</span>
                        </div>
                        <motion.ul className="gps-partners" {...gridMotion(0.05, 0.16)}>
                            {partnerMarkets.map((country) => (
                                <motion.li
                                    key={country.code}
                                    className="gps-partner"
                                    title={country.role}
                                    variants={fadeUpItem}
                                >
                                    <span className="gps-flag-wrap gps-flag-wrap--sm" aria-hidden="true">
                                        <Flag code={country.code} />
                                    </span>
                                    <strong>{country.name}</strong>
                                </motion.li>
                            ))}
                        </motion.ul>
                    </div>
                </motion.div>
            </div>
        </section>
    );
};

export default GlobalPresenceStrip;
