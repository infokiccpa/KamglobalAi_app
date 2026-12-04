import {
    Video,
    Brain,
    MessageCircle,
    Globe2,
    BarChart3,
    Users,
    GraduationCap,
    UserRound,
    School,
    HeartHandshake,
    BookOpen,
    Presentation,
} from 'lucide-react';

export const PRODUCT_GETTING_STARTED = [
    { title: 'Share your use case', desc: 'Tell us who will use the product and what you want to achieve.' },
    { title: 'Product walkthrough', desc: 'See the current release and the workflows relevant to you.' },
    { title: 'Review fit', desc: 'Discuss user groups, deployment, integrations, and data handling.' },
    { title: 'Agree next steps', desc: 'Plan a demonstration, evaluation, or onboarding conversation.' },
];

export const products = [
    {
        slug: 'learnx',
        name: 'LearnX',
        status: 'Live',
        to: '/products/learnx',
        image: '/images/learnx-hero.webp',
        alt: 'LearnX school management platform dashboard',
        cardDesc: 'One connected platform for school ERP, LMS and digital learning across school operations and stakeholder communication.',
        audience: ['School leadership', 'Administrators', 'Teachers', 'Parents', 'Students'],
    },
    {
        slug: 'eduaitutors',
        name: 'EduAiTutors',
        status: 'Live',
        to: '/products/eduaitutors',
        external: 'https://www.eduaitutors.com/',
        image: '/images/hm-eduaitutors.webp',
        alt: 'EduAiTutors online learning platform shown on laptop and tablet',
        cardDesc: 'Intelligent learning for NEET, JEE and foundation learners, with live classes, mock analytics and mentoring.',
        seo: {
            title: 'EduAiTutors | KAM Global AI',
            description: 'EduAiTutors brings digital learning, live instruction, assessments and performance insights together for NEET, JEE and foundation learners.',
        },
        hero: {
            title: 'Intelligent Learning. Personalised Guidance. Stronger Academic Foundations.',
            sub: 'Empowering students to learn with confidence through technology-enabled education, expert teaching and structured academic preparation.',
            body: 'EduAiTutors brings together digital learning, live instruction, academic assessments and intelligent performance insights to support students preparing for competitive examinations and strengthening their academic foundations. Designed for NEET, JEE and foundation learners, the platform helps students develop conceptual understanding, improve examination readiness and progress towards their academic goals.',
        },
        overview: {
            text: 'Every student has a different learning pace, level of understanding and academic journey. EduAiTutors combines structured teaching, digital learning resources, academic assessments and mentoring to create a more connected learning experience. By bringing learning, practice, assessment and performance insights into a digital environment, the platform helps students identify learning gaps, strengthen subject knowledge and prepare more effectively for examinations.',
            method: ['Learn', 'Practise', 'Assess', 'Improve'],
        },
        capabilities: [
            { icon: GraduationCap, title: 'NEET Preparation', desc: 'Structured academic learning and examination-oriented preparation for medical entrance aspirants.' },
            { icon: BookOpen, title: 'JEE Preparation', desc: 'Concept-focused learning and problem-solving practice for engineering entrance examinations.' },
            { icon: School, title: 'Foundation Programmes', desc: 'Strengthening fundamental concepts and preparing students for future academic challenges.' },
            { icon: Video, title: 'Live Interactive Classes', desc: 'Teacher-led digital sessions that support active learning and student participation.' },
            { icon: BarChart3, title: 'Mock Tests & Performance Analytics', desc: 'Examination-oriented practice with insights into results, progress and areas requiring improvement.' },
            { icon: MessageCircle, title: 'Academic Mentoring', desc: 'Structured guidance to help students stay focused on their learning objectives.' },
            { icon: Brain, title: 'Personalised Learning Support', desc: 'Learning guidance aligned with individual student performance and academic needs.' },
            { icon: Globe2, title: 'Connected Learning Journey', desc: 'A digital environment that brings teaching, practice, assessment and mentoring together.' },
        ],
        programs: ['NEET preparation', 'JEE preparation', 'Foundation programmes', 'Live classes', 'Mock tests & mentoring'],
        audience: [
            { icon: GraduationCap, title: 'NEET Aspirants', desc: 'Students preparing for medical entrance examinations who require structured learning and examination practice.' },
            { icon: BookOpen, title: 'JEE Aspirants', desc: 'Students developing mathematical, scientific and analytical capabilities for engineering entrance examinations.' },
            { icon: School, title: 'Foundation Learners', desc: 'Students seeking stronger academic fundamentals and early preparation for future competitive examinations.' },
            { icon: HeartHandshake, title: 'Parents', desc: 'Parents looking for structured academic support and greater understanding of their children\'s learning progress.' },
        ],
    },
    {
        slug: 'ai-powered-lms',
        name: 'AI-Powered LMS',
        status: 'Live',
        to: '/products/ai-powered-lms',
        image: '/images/hm-ai-lms.webp',
        alt: 'AI-Powered LMS interface with learning content cards shown on a laptop',
        cardDesc: 'A learning management platform for Pre-KG to Grade 12 with adaptive paths and multi-role access.',
        seo: {
            title: 'AI-Powered LMS | KAM Global AI',
            description: 'An AI-Powered LMS from KAM Global AI supporting learning from Pre-KG to Grade 12 with adaptive learning paths, multi-role access, and analytics.',
        },
        hero: {
            title: 'Support Learning with a More Connected Digital Platform',
            sub: 'Digital learning and education technology, with product details aligned to the current release.',
            body: 'Our AI-Powered LMS supports learning from Pre-KG to Grade 12 with adaptive learning paths, multi-role access, and analytics. Available features and roadmap items are confirmed during a product walkthrough, as not every AI capability is enabled for every deployment.',
        },
        overview: {
            text: 'The LMS connects learners, teachers, parents, and school leaders around one learning journey, from early foundations through to exam preparation.',
            grades: [
                { title: 'Pre-KG', desc: 'Early foundations and play-based learning' },
                { title: 'Elementary', desc: 'Core skills, Grades 1–5' },
                { title: 'Middle School', desc: 'Concept mastery, Grades 6–8' },
                { title: 'High School', desc: 'Exam preparation, Grades 9–12' },
            ],
        },
        capabilities: [
            { icon: Brain, title: 'Adaptive Learning Paths', desc: "Learning journeys that respond to each student's pace and strengths." },
            { icon: BarChart3, title: 'Analytics Dashboard', desc: 'Progress insights for educators, parents, and administrators.' },
            { icon: Users, title: 'Multi-Role Access', desc: 'Separate experiences for students, teachers, parents, and school leadership.' },
            { icon: BookOpen, title: 'Pre-KG to Grade 12', desc: 'One platform covering the full school learning journey.' },
        ],
        audience: [
            { icon: GraduationCap, title: 'Students', desc: 'Access learning content and follow their learning path.' },
            { icon: Presentation, title: 'Teachers', desc: 'Organise content and review learner progress.' },
            { icon: HeartHandshake, title: 'Parents', desc: 'Follow progress and stay informed.' },
            { icon: UserRound, title: 'School Leadership', desc: 'See learning insights across classes and grades.' },
        ],
    },
];

export const getProduct = (slug) => products.find((p) => p.slug === slug);
