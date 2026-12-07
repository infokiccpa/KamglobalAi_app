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
import CountUp from 'react-countup';
import {
    ArrowRight,
    ArrowUpRight,
    Laptop,
    Cloud,
    Users,
    Handshake,
    Shield,
    MapPin,
    GraduationCap,
    BookOpen,
    Brain,
    CheckCircle2,
    Building2,
    Layers,
    Headset,
    ClipboardCheck,
    UserSearch,
    HeartPulse,
    ShoppingCart,
    Landmark,
    Truck,
    FolderKanban,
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
    Megaphone,
    PenTool,
    Sparkles,
    Video,
    Globe,
    ShieldCheck,
    ExternalLink,
    MessageSquare,
} from 'lucide-react';
import HeroShowcase from '../components/HeroShowcase';
import GlobalPresenceStrip from '../components/GlobalPresenceStrip';
import IndustriesCoverflow from '../components/IndustriesCoverflow';
import Flag from '../components/Flag';
import { networkCountries } from '../data/countries';
import { OFFICE_SCHEDULES, localTime, useNow } from '../lib/officeHours';
import { Reveal } from '../components/motion/Reveal';
import {
    EASE_OUT,
    VIEWPORT,
    fadeUpItem,
    staggerParent,
} from '../components/motion/motionPresets';
import { request } from '../lib/api';
import './Home.css';
import './HomeDepth.css';

const contactLink = (subject) => `/contact?subject=${encodeURIComponent(subject)}#form`;

const products = [
    {
        theme: 'learnx',
        badge: 'Live',
        title: 'LearnX',
        tag: 'School ERP & LMS',
        catchphrase: 'One platform. Your entire school.',
        desc: 'Modular school ERP, LMS and AI Academic Studio for CBSE, ICSE and State Boards.',
        to: '/products/learnx',
        cta: 'Explore LearnX',
        site: { label: 'learnx.school', href: 'https://learnx.school' },
        icon: GraduationCap,
        image: '/images/products/learnx-site.png',
        alt: 'LearnX school platform preview on laptop',
        features: [
            { icon: Layers, label: 'School ERP' },
            { icon: BookOpen, label: 'LMS' },
            { icon: Sparkles, label: 'AI Studio' },
            { icon: CheckCircle2, label: 'Boards' },
        ],
    },
    {
        theme: 'edu',
        badge: 'Live',
        title: 'EduAiTutors',
        tag: 'NEET & JEE Coaching',
        catchphrase: 'Live coaching. Smarter revision.',
        desc: 'Live NEET and JEE coaching with AI mocks, mentorship and GCC-friendly batches.',
        to: '/products/eduaitutors',
        cta: 'Explore EduAiTutors',
        site: { label: 'eduaitutors.com', href: 'https://eduaitutors.com' },
        icon: BookOpen,
        image: '/images/products/eduaitutors-app.webp',
        alt: 'EduAiTutors learning app preview on tablet',
        features: [
            { icon: Laptop, label: 'Live coaching' },
            { icon: Brain, label: 'AI mocks' },
            { icon: Users, label: 'Mentorship' },
            { icon: Globe, label: 'GCC batches' },
        ],
    },
    {
        theme: 'lms',
        badge: 'Live',
        title: 'AI-Powered LMS',
        tag: 'Pre-KG to Grade 12',
        catchphrase: 'Personalised mastery at scale.',
        desc: 'Adaptive learning platform for Pre-KG to Grade 12 with multi-role access and analytics.',
        to: '/products/ai-powered-lms',
        cta: 'Explore AI LMS',
        site: { label: 'View product page', href: '/products/ai-powered-lms' },
        icon: Brain,
        image: '/images/products/ai-lms-app.webp',
        alt: 'AI-Powered LMS learning interface preview',
        features: [
            { icon: Brain, label: 'Adaptive' },
            { icon: BarChart3, label: 'Analytics' },
            { icon: Users, label: 'Multi-role' },
            { icon: GraduationCap, label: 'K-12' },
        ],
    },
];

const productProof = [
    { label: '3 live products', note: 'LearnX, EduAiTutors, AI LMS' },
    { label: 'Schools & coaching', note: 'Built for education workflows' },
    { label: 'India & GCC', note: 'Delivery and learner coverage' },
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
        covers: ['Business goals and context', 'Current systems and workflows', 'Constraints and priorities'],
        outcome: 'A shared understanding of the challenge',
    },
    {
        icon: FileText,
        title: 'Define',
        desc: 'Document scope, requirements, priorities, and how success will be measured.',
        covers: ['Scope and requirements', 'Priorities and milestones', 'How success will be measured'],
        outcome: 'A documented scope you review and approve',
    },
    {
        icon: Puzzle,
        title: 'Match',
        desc: 'Confirm the right capabilities, delivery engine, and engagement model.',
        covers: ['Capabilities and skills required', 'India or Philippines delivery engine', 'Best-fit engagement model'],
        outcome: 'A recommended delivery approach',
    },
    {
        icon: Handshake,
        title: 'Agree',
        desc: 'Align on timelines, roles, communication, and service expectations.',
        covers: ['Timelines and roles', 'Communication rhythm', 'Service expectations'],
        outcome: 'Clear commitments on both sides',
    },
    {
        icon: Rocket,
        title: 'Deliver',
        desc: 'Execute with regular reviews and transparent reporting as needs evolve.',
        covers: ['Execution against the agreed scope', 'Regular progress reviews', 'Transparent reporting'],
        outcome: 'Delivery that adapts as your needs evolve',
    },
];

const processPromises = [
    { icon: ClipboardCheck, text: 'Scope agreed before work begins' },
    { icon: RefreshCw, text: 'Regular reviews throughout delivery' },
    { icon: BarChart3, text: 'Transparent reporting as needs evolve' },
];

const advantages = [
    { icon: Briefcase, title: 'One accountable partner', desc: 'Technology, AI media, operations and HR & workforce coordinated through a single team and point of contact.' },
    { icon: Shield, title: 'KAM Group backing', desc: 'Enterprise stability, governance and Gulf regional trust from Kuwait.' },
    { icon: Code2, title: 'India engineering talent', desc: 'Software, cloud, AI and data delivery from the Bengaluru team.' },
    { icon: Headset, title: 'Philippines operations', desc: 'Customer experience, sales support and back-office capacity.' },
    { icon: UserSearch, title: 'HR & workforce reach', desc: 'Recruitment, staffing and payroll across India and the GCC.' },
    { icon: Layers, title: 'Consult, build and run', desc: 'Consulting, build, cloud, staffing, operations and products — Kuwait strategy with multi-hub execution.' },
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
        note: 'You need work delivered. Read how a client engagement works, then choose a service.',
        to: '/about#for-clients',
        icon: Briefcase,
    },
    {
        n: '02',
        title: 'Partners',
        note: 'You want to deliver or sell with us. Read how a partnership starts. It is not a job application.',
        to: '/about#for-partners',
        icon: Handshake,
    },
    {
        n: '03',
        title: 'Job seekers',
        note: 'You want a role. Open roles are listed on Careers, grouped by service.',
        to: '/careers#jobs',
        icon: UserSearch,
    },
];

const whoDivisions = [
    { label: 'IT & Technology', to: '/services/it-technology' },
    { label: 'AI Media & Creative', to: '/services/ai-media-creative' },
    { label: 'Outsourcing', to: '/services/business-outsourcing' },
    { label: 'HR Solutions', to: '/services/hr-solutions' },
    { label: 'EdTech', to: '/services/edtech' },
];

const helpLines = [
    {
        id: 'it',
        step: '01',
        icon: Laptop,
        title: 'IT and Technology',
        tagline: 'Software, cloud, AI and data, delivered from India.',
        source: { label: 'India · Bengaluru', codes: ['IN'], to: '/services/it-technology' },
        exploreLabel: 'Explore IT & Technology',
        exploreTo: '/services/it-technology',
        layout: 'list',
        client: { title: 'Client / Employer', text: 'Discuss a requirement', to: contactLink('India Technology Delivery') },
        seeker: { title: 'Job seeker', text: 'View careers', to: '/careers' },
        services: [
            { icon: Brain, label: 'AI and automation', to: '/services/it-technology/ai-automation' },
            { icon: Laptop, label: 'Software and app development', to: '/services/it-technology/software-engineering' },
            { icon: Cloud, label: 'Cloud and DevOps', to: '/services/it-technology/devops' },
            { icon: Shield, label: 'Managed IT support', to: '/services/it-technology/managed-support' },
        ],
        roles: ['Software engineering', 'AI / ML', 'Cloud', 'DevOps', 'Data', 'QA', 'UI / UX', 'Technical support'],
        slides: [
            { image: '/images/home/help/help-it-1.jpg', alt: 'A software engineer seen from behind, with a system diagram facing him on the monitor' },
            { image: '/images/home/help/help-it-2.jpg', alt: 'Two colleagues drawing a simple unlabeled diagram on a glass board' },
            { image: '/images/home/help/help-it-3.jpg', alt: 'An engineer looking into a server room while holding a closed notebook' },
        ],
    },
    {
        id: 'media',
        step: '02',
        icon: Clapperboard,
        title: 'AI media',
        tagline: 'AI video, design and content from India.',
        source: { label: 'India', codes: ['IN'], to: '/services/ai-media-creative' },
        exploreLabel: 'Explore AI Media & Creative',
        exploreTo: '/services/ai-media-creative',
        layout: 'list',
        client: { title: 'Client / Employer', text: 'Discuss a requirement', to: contactLink('Digital Marketing & Creative') },
        seeker: { title: 'Job seeker', text: 'View careers', to: '/careers' },
        services: [
            { icon: PenTool, label: 'Brand and design', to: '/services/ai-media-creative/brand-strategy' },
            { icon: Video, label: 'Video and motion', to: '/services/ai-media-creative/video-production' },
            { icon: Search, label: 'SEO and content', to: '/services/ai-media-creative/seo-content' },
            { icon: Megaphone, label: 'Marketing operations', to: '/services/ai-media-creative/advertising' },
        ],
        roles: ['Content', 'Brand design', 'Video editing', 'Motion', 'SEO support', 'Campaign coordination', 'Social creatives', 'Marketing operations'],
        slides: [
            { image: '/images/home/help/help-media-1.jpg', alt: 'An editor seen from behind, with a grid of stills facing him on the monitor' },
            { image: '/images/home/help/help-media-2.jpg', alt: 'Hands arranging navy, cream, and orange color cards on a wooden table' },
            { image: '/images/home/help/help-media-3.jpg', alt: 'Three colleagues looking at a wall screen of navy, cream, and orange blocks' },
        ],
    },
    {
        id: 'ops',
        step: '03',
        icon: Headset,
        title: 'Outsourcing Solutions',
        tagline: 'Customer experience, sales support and back-office work from the Philippines, with partnership reach in more countries.',
        places: [
            { code: 'PH', name: 'Philippines' },
            { code: 'IN', name: 'India' },
            { code: 'GH', name: 'Ghana' },
            { code: 'MA', name: 'Morocco' },
            { code: 'VN', name: 'Vietnam' },
            { code: 'ID', name: 'Indonesia' },
            { code: 'TN', name: 'Tunisia' },
            { code: 'KE', name: 'Kenya' },
        ],
        exploreLabel: 'Explore Outsourcing Solutions',
        exploreTo: '/services/business-outsourcing',
        layout: 'list',
        client: { title: 'Client / Employer', text: 'Discuss a requirement', to: contactLink('Philippines Operations') },
        seeker: { title: 'Job seeker', text: 'View careers', to: '/careers' },
        services: [
            { icon: Brain, label: 'AI outsourcing', to: '/services/business-outsourcing/ai-outsourcing' },
            { icon: Sparkles, label: 'AI media', to: '/services/business-outsourcing/ai-media' },
            { icon: Headset, label: 'Customer service and support', to: '/services/business-outsourcing/customer-support' },
            { icon: BarChart3, label: 'Sales and lead generation', to: '/services/business-outsourcing/sales-support' },
            { icon: FolderKanban, label: 'Back office and BPO', to: '/services/business-outsourcing/bpo' },
            { icon: ClipboardCheck, label: 'Virtual assistance', to: '/services/business-outsourcing/virtual-assistance' },
        ],
        roles: ['Customer service', 'Telesales', 'Appointment setting', 'Customer success', 'Virtual assistance', 'Data entry', 'L1 helpdesk', 'Recruitment support'],
        slides: [
            { image: '/images/home/help/help-ops-1.jpg', alt: 'Two support specialists seen from behind, with both laptop screens facing them' },
            { image: '/images/home/help/help-ops-2.jpg', alt: 'A headset specialist speaking with a colleague across a table of closed notebooks' },
            { image: '/images/home/help/help-ops-3.jpg', alt: 'An assistant sorting blank folders beside a closed laptop' },
        ],
    },
    {
        id: 'hr',
        step: '04',
        icon: UserSearch,
        title: 'HR and Recruitment',
        tagline: 'Hiring, contract staffing and payroll in the markets we already serve.',
        source: { label: 'India and the GCC', codes: ['IN', 'KW', 'SA', 'QA', 'BH', 'AE'], to: '/services/hr-solutions' },
        exploreLabel: 'Explore HR Solutions',
        exploreTo: '/services/hr-solutions',
        layout: 'list',
        client: { title: 'Client / Employer', text: 'Request staff', to: contactLink('HR Partnership') },
        seeker: { title: 'Job seeker', text: 'View openings', to: '/careers' },
        services: [
            { icon: UserSearch, label: 'Recruitment', to: '/services/hr-solutions/recruitment' },
            { icon: Users, label: 'Contract staffing', to: '/services/hr-solutions/contract-staffing' },
            { icon: ClipboardCheck, label: 'Payroll administration', to: '/services/hr-solutions/payroll' },
            { icon: Briefcase, label: 'Executive search', to: '/services/hr-solutions/executive-search' },
        ],
        roles: ['Recruitment', 'Contract staffing', 'Payroll administration', 'Executive search', 'HR systems', 'Permanent hiring'],
        slides: [
            { image: '/images/home/help/help-hr-1.jpg', alt: 'A recruiter seen from behind, with the laptop screen facing him during a hiring conversation' },
            { image: '/images/home/help/help-hr-2.jpg', alt: 'A supervisor briefing three colleagues around a table with a closed notebook' },
            { image: '/images/home/help/help-hr-3.jpg', alt: 'A payroll specialist seen from behind, with the monitor facing her' },
        ],
    },
];

const helpPaths = [
    {
        title: 'Client',
        text: 'Scope an engagement and choose a service.',
        to: '/about#for-clients',
        icon: Users,
    },
    {
        title: 'Partner',
        text: 'Deliver or sell with us — not a job application.',
        to: '/about#for-partners',
        icon: Handshake,
    },
    {
        title: 'Job seeker',
        text: 'Browse open roles by service line.',
        to: '/careers#jobs',
        icon: Briefcase,
    },
];

const helpVisuals = {
    it: { icon: Code2, src: '/images/home/help/help-card-it.jpg', alt: 'Laptop showing an abstract code layout' },
    media: { icon: Video, src: '/images/home/help/help-card-media.jpg', alt: 'Cinema camera on a tripod' },
    ops: { icon: Headset, src: '/images/home/help/help-card-ops.jpg', alt: 'Black headset with orange ear cushions' },
    hr: { icon: Briefcase, src: '/images/home/help/help-card-hr.jpg', alt: 'Orange office chair in a dark office' },
};

const HelpBoard = () => {
    const reduced = useReducedMotion();

    return (
        <div className="hm-help-board">
            <div className="hm-help-audience">
                <p className="hm-help-label">I am a</p>
                <ul className="hm-help-rail">
                    {helpPaths.map((path, index) => (
                        <motion.li
                            key={path.title}
                            initial={reduced ? false : { opacity: 0, y: 18 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.2, margin: '0px 0px -40px 0px' }}
                            transition={{ duration: 0.55, delay: index * 0.06, ease: EASE_OUT }}
                        >
                            <Link to={path.to} className="hm-help-rail-link">
                                <span className="hm-help-rail-icon" aria-hidden="true">
                                    <path.icon size={18} strokeWidth={1.9} />
                                </span>
                                <span className="hm-help-rail-copy">
                                    <strong>{path.title}</strong>
                                    <small>{path.text}</small>
                                </span>
                                <ArrowRight className="hm-help-rail-arrow" size={16} aria-hidden="true" />
                            </Link>
                        </motion.li>
                    ))}
                </ul>
            </div>

            <div className="hm-help-work">
                <div className="hm-help-work-head">
                    <p className="hm-help-label">Looking for</p>
                    <p className="hm-help-work-note">Four divisions. One accountable partner.</p>
                </div>

                <div className="hm-help-mosaic">
                    {helpLines.map((line, index) => {
                        const visual = helpVisuals[line.id];
                        const featured = line.services.slice(0, 4);
                        const place =
                            line.source?.label ||
                            (line.places ? line.places.slice(0, 3).map((p) => p.name).join(' · ') : null);

                        return (
                            <motion.article
                                key={line.id}
                                className="hm-help-tile"
                                initial={reduced ? false : { opacity: 0, y: 28 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2, margin: '0px 0px -40px 0px' }}
                                transition={{ duration: 0.65, delay: index * 0.08, ease: EASE_OUT }}
                            >
                                <Link to={line.exploreTo} className="hm-help-tile-media" tabIndex={-1} aria-hidden="true">
                                    <img
                                        src={visual.src}
                                        alt=""
                                        width={1280}
                                        height={720}
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </Link>
                                <div className="hm-help-tile-body">
                                    <div className="hm-help-tile-meta">
                                        <span className="hm-help-tile-step" aria-hidden="true">
                                            {line.step}
                                        </span>
                                        <span className="hm-help-tile-mark" aria-hidden="true">
                                            <visual.icon size={16} strokeWidth={2} />
                                        </span>
                                        {place ? <span className="hm-help-tile-place">{place}</span> : null}
                                    </div>
                                    <h3>
                                        <Link to={line.exploreTo}>{line.title}</Link>
                                    </h3>
                                    <p>{line.tagline}</p>
                                    <ul className="hm-help-tile-links">
                                        {featured.map((item) => (
                                            <li key={item.to}>
                                                <Link to={item.to}>{item.label}</Link>
                                            </li>
                                        ))}
                                    </ul>
                                    <Link to={line.exploreTo} className="hm-help-tile-go">
                                        {line.exploreLabel}
                                        <ArrowRight size={15} aria-hidden="true" />
                                    </Link>
                                </div>
                            </motion.article>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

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
    const photoY = useTransform(scrollYProgress, [0, 1], reduced ? ['0%', '0%'] : ['-6%', '8%']);
    const photoScale = useTransform(scrollYProgress, [0, 1], reduced ? [1, 1] : [1.12, 1]);

    return (
        <section className="hm-about hm-who" id="who-we-are" aria-labelledby="hm-who-title" ref={sectionRef}>
            <div className="container">
                <div className="hm-who-top">
                    <Reveal y={28}>
                        <header className="hm-who-head">
                            <p className="hm-who-kicker">Who We Are</p>
                            <h2 id="hm-who-title">
                                <span>Technology, Talent,</span>
                                <span>Operations and Media</span>
                            </h2>
                            <p className="hm-who-aim">
                                Aligned to <span>your goals</span>
                            </p>
                        </header>
                    </Reveal>

                    <Reveal delay={0.12} y={24} className="hm-who-intro">
                        <p className="hm-who-lead">
                            KAM Global AI is an international technology and business solutions company. We help
                            organisations build software, run operations, grow teams and create content — through
                            five divisions, with Kuwait relationships and delivery across India and the Philippines.
                        </p>
                        <motion.ul
                            className="hm-who-divisions"
                            aria-label="Service divisions"
                            {...gridMotion(0.06, 0.18)}
                        >
                            {whoDivisions.map((item) => (
                                <motion.li key={item.to} variants={fadeUpItem}>
                                    <Link to={item.to}>{item.label}</Link>
                                </motion.li>
                            ))}
                        </motion.ul>
                    </Reveal>
                </div>

                <div className="hm-who-grid">
                    <Reveal className="hm-who-photo" y={36} x={-12}>
                        <div className="hm-who-frame">
                            <motion.img
                                src="/images/hm-who-we-are.webp"
                                alt="KAM Group executive shaking hands with the KAM Global AI technology and operations team in a bright office"
                                loading="lazy"
                                width="1024"
                                height="768"
                                style={{ y: photoY, scale: photoScale }}
                            />
                            <motion.div
                                className="hm-who-caption"
                                initial={reduced ? false : { opacity: 0, y: 18 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={VIEWPORT}
                                transition={{ duration: 0.65, delay: 0.25, ease: EASE_OUT }}
                            >
                                <span>
                                    <Shield size={15} aria-hidden="true" />
                                    <span>
                                        <strong>Backed by KAM Global</strong>
                                        <small>Kuwait HQ</small>
                                    </span>
                                </span>
                                <span>
                                    <MapPin size={15} aria-hidden="true" />
                                    <span>
                                        <strong>One partner, five divisions</strong>
                                        <small>Kuwait · India · Philippines</small>
                                    </span>
                                </span>
                            </motion.div>
                        </div>
                    </Reveal>

                    <Reveal className="hm-who-panel" delay={0.1} y={32} x={12}>
                        <p className="hm-who-panel-label">How you engage with us</p>
                        <motion.ol className="hm-who-lines" {...gridMotion(0.1, 0.12)}>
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
                                            </span>
                                            <ArrowRight size={16} aria-hidden="true" />
                                        </Link>
                                    </motion.li>
                                );
                            })}
                        </motion.ol>

                        <motion.p
                            className="hm-who-backing"
                            initial={reduced ? false : { opacity: 0, y: 14 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={VIEWPORT}
                            transition={{ duration: 0.6, delay: 0.2, ease: EASE_OUT }}
                        >
                            <Handshake size={18} aria-hidden="true" />
                            Strategically backed by KAM Global, Kuwait — connecting regional business trust with
                            reliable delivery, AI products and long-term partnership.
                        </motion.p>

                        <motion.div className="hm-who-facts" {...gridMotion(0.08, 0.18)}>
                            <motion.div variants={fadeUpItem}>
                                <strong>
                                    <CountUp end={25} duration={2} enableScrollSpy scrollSpyOnce />
                                    <em>+</em>
                                </strong>
                                <span>Years group legacy</span>
                            </motion.div>
                            <motion.div variants={fadeUpItem}>
                                <strong>
                                    <CountUp end={5} duration={2} enableScrollSpy scrollSpyOnce />
                                </strong>
                                <span>Service divisions</span>
                            </motion.div>
                            <motion.div variants={fadeUpItem}>
                                <strong>
                                    <CountUp end={networkCountries.length} duration={2} enableScrollSpy scrollSpyOnce />
                                </strong>
                                <span>Countries in our network</span>
                            </motion.div>
                        </motion.div>

                        <motion.div
                            className="hm-who-foot"
                            initial={reduced ? false : { opacity: 0, y: 12 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={VIEWPORT}
                            transition={{ duration: 0.55, delay: 0.28, ease: EASE_OUT }}
                        >
                            <div className="hm-who-iso">
                                <IsoBadge />
                            </div>
                            <div className="hm-who-actions">
                                <Link to="/about" className="hm-btn hm-btn-primary">
                                    About KAM Global AI <ArrowRight size={15} />
                                </Link>
                                <a href="#global-presence" className="hm-text-link">
                                    See where we operate <ArrowRight size={15} />
                                </a>
                            </div>
                        </motion.div>
                    </Reveal>
                </div>
            </div>
        </section>
    );
};

const ProcessJourney = () => (
    <div className="hm-work">
        <ol className="hm-work-path">
            {processSteps.map((step, index) => (
                <motion.li
                    key={step.title}
                    className="hm-work-item"
                    initial={{ opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={{ duration: 0.65, delay: index * 0.08, ease: EASE_OUT }}
                >
                    <span className="hm-work-num">{String(index + 1).padStart(2, '0')}</span>
                    <div className="hm-work-card">
                        <h3>
                            <step.icon size={18} aria-hidden="true" />
                            {step.title}
                        </h3>
                        <p>{step.desc}</p>
                        <p className="hm-work-outcome">
                            <small>Outcome</small>
                            {step.outcome}
                        </p>
                        <ul>
                            {step.covers.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>
                </motion.li>
            ))}
        </ol>
        <ul className="hm-work-promises">
            {processPromises.map((item) => (
                <li key={item.text}>
                    <item.icon size={16} aria-hidden="true" />
                    {item.text}
                </li>
            ))}
        </ul>
    </div>
);

const CLIENTS = [
    { name: '9to6 Consultants', src: '/images/clients/9to6-consultants.png', sector: 'Consultancy' },
    { name: 'CGrey', src: '/images/clients/cgrey.svg', sector: 'Campus partner' },
    { name: 'G.P.P. Education Trust', src: '/images/clients/gpp-education-trust.jpg', sector: 'Education trust' },
];

const ClientTrust = () => (
    <aside className="hm-clients" aria-labelledby="hm-clients-title">
        <header className="hm-clients-copy">
            <p className="hm-who-kicker">Clients</p>
            <h3 id="hm-clients-title" className="hm-clients-title">
                Trusted by our valued clients
            </h3>
            <p className="hm-clients-note">
                Education trusts, consultancies and campus teams we work with.
            </p>
        </header>
        <ul className="hm-clients-list">
            {CLIENTS.map((client) => (
                <li key={client.name} className="hm-clients-card">
                    <span className="hm-clients-mark">
                        <img src={client.src} alt="" loading="lazy" decoding="async" />
                    </span>
                    <span className="hm-clients-meta">
                        <strong>{client.name}</strong>
                        <small>{client.sector}</small>
                    </span>
                </li>
            ))}
        </ul>
    </aside>
);

const ProductShowcase = () => (
    <div className="hm-psuite">
        <Reveal y={20} x={-10}>
            <aside className="hm-psuite-aside" aria-label="Product trust signals">
                <div className="hm-psuite-trust">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <span>Trusted by schools &amp; institutions</span>
                </div>
                <ul className="hm-psuite-proof">
                    {productProof.map((item) => (
                        <li key={item.label}>
                            <strong>{item.label}</strong>
                            <small>{item.note}</small>
                        </li>
                    ))}
                </ul>
            </aside>
        </Reveal>

        <motion.ul className="hm-psuite-grid" {...gridMotion(0.1, 0.08)}>
            {products.map((product) => {
                const Icon = product.icon;
                const siteIsExternal = product.site.href.startsWith('http');
                return (
                    <motion.li
                        key={product.title}
                        className={`hm-psuite-card hm-psuite-card--${product.theme}`}
                        variants={fadeUpItem}
                    >
                        <div className="hm-psuite-card-head">
                            <span className="hm-psuite-icon" aria-hidden="true">
                                <Icon size={22} strokeWidth={1.8} />
                            </span>
                            <div className="hm-psuite-title-row">
                                <h3>{product.title}</h3>
                                <span className="hm-psuite-live">{product.badge}</span>
                            </div>
                        </div>
                        <span className="hm-psuite-tag">{product.tag}</span>
                        <p className="hm-psuite-catch">{product.catchphrase}</p>
                        <p className="hm-psuite-desc">{product.desc}</p>

                        <Link to={product.to} className="hm-psuite-shot">
                            <img
                                src={product.image}
                                alt={product.alt}
                                width={1024}
                                height={640}
                                loading="lazy"
                                decoding="async"
                            />
                        </Link>

                        <ul className="hm-psuite-features">
                            {product.features.map((feature) => {
                                const FeatureIcon = feature.icon;
                                return (
                                    <li key={feature.label}>
                                        <FeatureIcon size={14} aria-hidden="true" />
                                        <span>{feature.label}</span>
                                    </li>
                                );
                            })}
                        </ul>

                        <div className="hm-psuite-actions">
                            <Link to={product.to} className="hm-psuite-cta">
                                {product.cta} <ArrowRight size={15} aria-hidden="true" />
                            </Link>
                            {siteIsExternal ? (
                                <a
                                    href={product.site.href}
                                    className="hm-psuite-site"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    {product.site.label} <ExternalLink size={13} aria-hidden="true" />
                                </a>
                            ) : (
                                <Link to={product.site.href} className="hm-psuite-site">
                                    {product.site.label} <ExternalLink size={13} aria-hidden="true" />
                                </Link>
                            )}
                        </div>
                    </motion.li>
                );
            })}
        </motion.ul>

        <Reveal delay={0.12} y={16} className="hm-psuite-banner">
            <p>
                <span className="hm-psuite-banner-rule" aria-hidden="true" />
                Not sure which product fits your needs? Get guidance from our product team.
            </p>
            <Link to={contactLink('Products')} className="hm-psuite-banner-cta">
                <MessageSquare size={15} aria-hidden="true" />
                Talk to Our Product Team
                <ArrowRight size={15} aria-hidden="true" />
            </Link>
        </Reveal>
    </div>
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
                <title>KAM Global AI | Empowering Businesses Through Technology, Talent &amp; Innovation</title>
                <meta
                    name="description"
                    content="KAM Global AI is an international technology and business solutions company headquartered in Kuwait, with operations in India. Explore IT & Technology, AI Media & Creative, Outsourcing, HR Solutions and EdTech — one global partner, worldwide delivery."
                />
                <meta
                    name="keywords"
                    content="KAM Global AI, Kuwait technology company, IT solutions, AI media, outsourcing solutions, HR solutions, EdTech, software development, business process outsourcing, digital transformation, India delivery, global partner"
                />
                <link rel="canonical" href="https://kamglobalai.com/" />
                <meta property="og:url" content="https://kamglobalai.com/" />
                <meta property="og:title" content="KAM Global AI | Empowering Businesses Through Technology, Talent & Innovation" />
                <meta
                    property="og:description"
                    content="One global partner for IT, AI Media, Outsourcing, HR and EdTech — headquartered in Kuwait with operations in India and worldwide delivery."
                />
            </Helmet>

            {/* 1. Hero */}
            <HeroShowcase />

            {/* 1b. Below-hero global network strip (immediately after hero) */}
            <GlobalPresenceStrip />

            <HomeAds />

            {/* 2. Intro */}
            <WhoWeAreSection />


            <section className="hm-help" id="how-we-help" aria-labelledby="hm-help-title">
                <div className="container">
                    <Reveal y={24}>
                        <header className="hm-band-head">
                            <p className="hm-who-kicker">How can we help you?</p>
                            <h2 id="hm-help-title">
                                <span>Choose your path.</span>
                                <span className="hm-help-accent"> Find the right team.</span>
                            </h2>
                            <p className="hm-band-lead">
                                Tell us who you are, then pick the division that matches the work.
                            </p>
                        </header>
                    </Reveal>
                    <HelpBoard />
                </div>
            </section>

            {/* 7. Industries */}
            <section className="hm-industries" id="industries" aria-labelledby="hm-industries-title">
                <div className="container">
                    <Reveal y={24}>
                        <header className="hm-band-head">
                            <p className="hm-who-kicker">Industries</p>
                            <h2 id="hm-industries-title">
                                <span>Built for different</span>
                                <span>industries</span>
                            </h2>
                            <p className="hm-band-lead">
                                We work to understand the workflows, customers, and operating requirements that make each
                                industry different. Explore how our technology and support capabilities may apply to your
                                sector.
                            </p>
                        </header>
                    </Reveal>
                    <IndustriesCoverflow items={industries} />
                    <Reveal delay={0.1} y={12} className="hm-section-footer">
                        <Link to="/industries" className="hm-btn hm-btn-outline">
                            Explore Industries <ArrowRight size={15} />
                        </Link>
                    </Reveal>
                </div>
            </section>

            {/* 9. Products */}
            <section className="hm-products hm-prod-section" id="products" aria-labelledby="hm-products-title">
                <div className="container">
                    <Reveal y={24}>
                        <header className="hm-band-head hm-psuite-head">
                            <p className="hm-who-kicker">Our Products</p>
                            <h2 id="hm-products-title">
                                <span>Digital products from</span>
                                <span className="hm-help-accent"> KAM Global AI</span>
                            </h2>
                            <p className="hm-band-lead">
                                A focused suite of education products — built for schools, learners and institutions.
                            </p>
                        </header>
                    </Reveal>
                    <ProductShowcase />
                    <Reveal delay={0.1} y={12} className="hm-section-footer">
                        <Link to="/products" className="hm-btn hm-btn-outline">
                            Explore Our Products <ArrowRight size={15} />
                        </Link>
                    </Reveal>
                </div>
            </section>

            {/* 10. How we work */}
            <section className="hm-process hm-work-section" id="how-we-work" aria-labelledby="hm-work-title">
                <div className="container">
                    <Reveal y={24}>
                        <header className="hm-band-head">
                            <p className="hm-who-kicker">How We Work</p>
                            <h2 id="hm-work-title" className="hm-work-title">
                                <span>Clear scope.</span>
                                <span>Collaborative delivery.</span>
                            </h2>
                            <p className="hm-band-lead">
                                We begin by understanding your goals, defining requirements, confirming the appropriate
                                capabilities, and agreeing on delivery expectations before work begins.
                            </p>
                        </header>
                    </Reveal>
                    <ProcessJourney />
                    <Reveal delay={0.1} y={12} className="hm-section-footer">
                        <Link to="/about#approach" className="hm-btn hm-btn-outline">
                            How We Engage <ArrowRight size={15} />
                        </Link>
                    </Reveal>
                </div>
            </section>

            {/* 11. Why */}
            <section className="hm-why">
                <div className="container">
                    <div className="hm-wy">
                        <Reveal className="hm-wy-media" y={24}>
                            <figure className="hm-wy-photo">
                                <img
                                    src="/office_team_collab.webp"
                                    alt="Two KAM Global AI consultants reviewing a client delivery plan on a laptop"
                                    loading="lazy"
                                    width="1024"
                                    height="1024"
                                />
                                <figcaption className="hm-wy-badge">
                                    <span className="hm-wy-badge-icon" aria-hidden="true">
                                        <Handshake size={18} />
                                    </span>
                                    <span>
                                        <strong>One accountable partner</strong>
                                        <small>Across five divisions</small>
                                    </span>
                                </figcaption>
                            </figure>
                            <nav className="hm-wy-lines" aria-label="Service lines">
                                {whyLines.map((l) => (
                                    <Link key={l.to} to={l.to} className="hm-wy-line">
                                        <l.icon size={16} aria-hidden="true" />
                                        {l.label}
                                        <ArrowUpRight size={14} aria-hidden="true" className="hm-wy-line-arrow" />
                                    </Link>
                                ))}
                            </nav>
                        </Reveal>

                        <div className="hm-wy-content">
                            <header className="hm-band-head">
                                <p className="hm-who-kicker">Why KAM Global AI</p>
                                <h2>
                                    <span>Global capability. Local trust.</span>
                                    <span>Proven execution.</span>
                                </h2>
                            </header>
                            <Reveal delay={0.2} y={16}>
                                <p className="hm-wy-lead">
                                    Clients choose us for one accountable partner across technology, AI media, operations and HR
                                    &amp; workforce: regional relationships and governance paired with cost-efficient,
                                    high-quality delivery.
                                </p>
                            </Reveal>

                            <motion.ol className="hm-wy-list" {...gridMotion(0.07, 0.15)}>
                                {advantages.map((a, i) => (
                                    <motion.li key={a.title} className="hm-wy-item" variants={fadeUpItem}>
                                        <span className="hm-wy-icon" aria-hidden="true">
                                            <a.icon size={18} />
                                        </span>
                                        <div>
                                            <h3>
                                                <span className="hm-wy-num" aria-hidden="true">
                                                    {String(i + 1).padStart(2, '0')}
                                                </span>
                                                {a.title}
                                            </h3>
                                            <p>{a.desc}</p>
                                        </div>
                                    </motion.li>
                                ))}
                            </motion.ol>

                            <Reveal delay={0.2} y={12} className="hm-why-actions">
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
                        <header className="hm-band-head">
                            <p className="hm-who-kicker">Global Presence</p>
                            <h2>
                                <span>Three hubs. Nine countries.</span>
                                <span>One delivery standard.</span>
                            </h2>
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
