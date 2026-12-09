import {
    BarChart3,
    BookOpen,
    Brain,
    Clapperboard,
    Cloud,
    Code2,
    GraduationCap,
    Headset,
    Megaphone,
    PenTool,
    RefreshCw,
    Rocket,
    School,
    Search,
    Shield,
    TrendingUp,
    UserSearch,
    Users,
    Video,
    Wallet,
} from 'lucide-react';

/** Hero content for each service division page banner. */
export const divisionHeroes = {
    'it-technology': {
        tagline: 'Software, cloud, AI and support — scoped clearly before delivery starts.',
        image: '/images/hero-generated/hx-svc-it.jpg',
        alt: 'Engineer working on software and network systems at a desk',
        highlights: [
            { icon: Code2, label: 'Build Reliable Software' },
            { icon: Cloud, label: 'Scale On The Cloud' },
            { icon: Shield, label: 'Secure Operations' },
            { icon: Rocket, label: 'Ship With Clarity' },
        ],
    },
    'ai-media-creative': {
        tagline: 'Brand, video, content and campaigns — reviewed by people before delivery.',
        image: '/images/hero-generated/hx-svc-media.jpg',
        alt: 'Creative professional reviewing visual assets on a design monitor',
        highlights: [
            { icon: PenTool, label: 'Strengthen Your Brand' },
            { icon: Video, label: 'Produce Clear Media' },
            { icon: Megaphone, label: 'Run Marketing Ops' },
            { icon: Search, label: 'Grow Content Reach' },
        ],
    },
    'business-outsourcing': {
        tagline: 'Customer support, sales and back-office capacity with clear ownership.',
        image: '/images/hero-generated/hx-svc-outsourcing.jpg',
        alt: 'Customer support team working with headsets in a delivery centre',
        highlights: [
            { icon: Headset, label: 'Support Your Customers' },
            { icon: TrendingUp, label: 'Grow Sales Pipelines' },
            { icon: Brain, label: 'Add AI Capacity' },
            { icon: RefreshCw, label: 'Steady Back Office' },
        ],
    },
    'hr-solutions': {
        tagline: 'End-to-end human capital solutions for your business growth.',
        image: '/images/services/division-hr-banner.jpg',
        alt: 'Diverse professionals representing HR solutions across industries',
        highlights: [
            { icon: Users, label: 'Find Talent Faster' },
            { icon: UserSearch, label: 'Scale Your Workforce' },
            { icon: Wallet, label: 'Streamline HR Operations' },
            { icon: BarChart3, label: 'Improve Productivity' },
        ],
    },
    edtech: {
        tagline: 'Learning platforms and education products for schools and institutions.',
        image: '/images/hero-generated/hx-svc-edtech.jpg',
        alt: 'Teacher and students using tablets for digital learning in a classroom',
        highlights: [
            { icon: School, label: 'Run School Systems' },
            { icon: BookOpen, label: 'Deliver Digital Learning' },
            { icon: GraduationCap, label: 'Support Institutions' },
            { icon: Clapperboard, label: 'Engage Learners' },
        ],
    },
};
