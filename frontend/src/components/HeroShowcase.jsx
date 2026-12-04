import { motion, useReducedMotion } from 'framer-motion';
import {
    Building2,
    CalendarCheck,
    Code2,
    Globe,
    Layers,
} from 'lucide-react';
import HeroButton from './hero/HeroButton';
import TrustIndicator from './hero/TrustIndicator';
import HeroVisualCard from './hero/HeroVisualCard';
import './HeroShowcase.css';

const EASE = [0.16, 1, 0.3, 1];

const TRUST_INDICATORS = [
    { icon: Building2, label: 'Kuwait-backed business relationships' },
    { icon: Code2, label: 'Technology delivery from India' },
    { icon: Globe, label: 'Global operations support from the Philippines' },
];

const PRIMARY_VISUAL = {
    src: '/images/about/about-hero-team.webp',
    alt: 'International leadership, technology, and operations colleagues collaborating across Kuwait, India, and global hubs',
    title: 'One Global Partner. Worldwide Delivery.',
    subtitle: 'Kuwait governance paired with engineering in India and operations in the Philippines.',
    to: '/about',
    width: 1200,
    height: 800,
};

const SUPPORTING_VISUALS = [
    {
        src: '/images/hero-generated/hx-it-technology.webp',
        alt: 'Engineers collaborating at dual monitors while reviewing software architecture and cloud systems',
        title: 'IT & Technology',
        subtitle: 'Software engineering & cloud infrastructure',
        to: '/services/it-technology',
        width: 1280,
        height: 720,
    },
    {
        src: '/images/hero-generated/hx-global-outsourcing.webp',
        alt: 'Customer support and operations specialists collaborating on a modern global outsourcing floor',
        title: 'Global Outsourcing',
        subtitle: 'Business operations & customer support',
        to: '/services/business-outsourcing',
        width: 1280,
        height: 720,
    },
    {
        src: '/images/hero-generated/hx-ai-digital-media.webp',
        alt: 'Creative team reviewing AI video production and digital media assets in a studio',
        title: 'AI & Digital Media',
        subtitle: 'Creative tech, AI production & digital media',
        to: '/services/ai-media-creative',
        width: 1280,
        height: 720,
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
            <div className="container hx-grid">
                <div className="hx-content">
                    <motion.p className="hx-eyebrow" {...entrance(reduced, 0.04)}>
                        <span className="hx-eyebrow-rule" aria-hidden="true" />
                        <span>Software Development · AI &amp; Automation · Global Outsourcing · Digital Media</span>
                    </motion.p>

                    <motion.h1 id="hx-title" className="hx-title" {...entrance(reduced, 0.1)}>
                        <span>Technology. Talent. AI.</span>
                        <span>
                            Built for <em className="hx-title-accent">Business Growth.</em>
                        </span>
                    </motion.h1>

                    <motion.p className="hx-subhead" {...entrance(reduced, 0.16)}>
                        One Global Partner. Multiple Solutions. Worldwide Delivery.
                    </motion.p>

                    <motion.div className="hx-description" {...entrance(reduced, 0.22)}>
                        <p>
                            KAM Global helps businesses transform, scale and operate smarter through custom software
                            development, AI-powered automation, IT services, business process outsourcing, HR
                            solutions and digital media services.
                        </p>
                        <p>
                            With strategic backing from Kuwait and delivery capabilities across India and the
                            Philippines, we connect businesses with technology, talent and operational expertise.
                        </p>
                    </motion.div>

                    <motion.div className="hx-actions" {...entrance(reduced, 0.28)}>
                        <HeroButton to="/services" variant="primary" icon={Layers}>
                            Explore Our Solutions
                        </HeroButton>
                        <HeroButton to="/contact" variant="secondary" icon={CalendarCheck}>
                            Schedule a Consultation
                        </HeroButton>
                    </motion.div>

                    <motion.ul className="hx-trust" aria-label="Core delivery pillars" {...entrance(reduced, 0.34)}>
                        {TRUST_INDICATORS.map((item) => (
                            <TrustIndicator key={item.label} icon={item.icon} label={item.label} />
                        ))}
                    </motion.ul>
                </div>

                <motion.div className="hx-visuals" {...entrance(reduced, 0.18)}>
                    <HeroVisualCard
                        {...PRIMARY_VISUAL}
                        variant="primary"
                        priority
                    />
                    <div className="hx-support-grid">
                        {SUPPORTING_VISUALS.map((panel) => (
                            <HeroVisualCard
                                key={panel.title}
                                {...panel}
                                variant="supporting"
                            />
                        ))}
                    </div>
                </motion.div>
            </div>
        </section>
    );
};

export default HeroShowcase;
