import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Building2, Clapperboard, Code2, Globe, Users, Briefcase, FileDown } from 'lucide-react';
import { Seo, PageHero, Section, CardGrid, CtaBand } from '../components/page/PageKit';
import { contactLink } from '../data/links';
import { apiUrl, request } from '../lib/api';

const COMPANY_PROFILE_PDF = '/downloads/KAM-Global-Group-Company-Profile.pdf';

const caseStudies = [
    {
        image: '/images/products/learnx-app.webp',
        alt: 'LearnX school dashboard showing students, attendance and fee collection',
        title: 'LearnX',
        desc: 'School ERP, LMS and AI Academic Studio for CBSE, ICSE and State Boards.',
        tag: 'Internal product',
        to: '/resources/case-studies',
        cta: 'Read the story',
    },
    {
        image: '/images/products/eduaitutors-app.webp',
        alt: 'EduAiTutors website showing the Foundation Program for Classes 6 to 10',
        title: 'EduAiTutors',
        desc: 'Live NEET and JEE coaching with AI mock tests and mentorship.',
        tag: 'Internal product',
        to: '/resources/case-studies',
        cta: 'Read the story',
    },
    {
        image: '/images/products/ai-lms-app.webp',
        alt: 'AI-Powered LMS home page with a personalised study plan',
        title: 'AI-Powered LMS',
        desc: 'Adaptive learning for Pre-KG to Grade 12 with personalised study plans.',
        tag: 'Internal product',
        to: '/resources/case-studies',
        cta: 'Read the story',
    },
];

const profile = [
    { icon: Building2, title: 'About us', desc: 'Who we are, how we work and our leadership.', to: '/about', cta: 'Read more' },
    { icon: Code2, title: 'IT & Technology Solutions & Services', desc: 'Software, apps, cloud, DevOps, QA and cybersecurity.', to: '/services/it-technology', cta: 'Explore IT services' },
    { icon: Globe, title: 'Outsourcing Solutions & Services', desc: 'IT, AI and BPO teams — CX, sales, finance ops and BOT.', to: '/services/business-outsourcing', cta: 'Explore outsourcing' },
    { icon: Clapperboard, title: 'Digital AI Media & Marketing Solutions', desc: 'AI-powered brand, design, video and digital marketing.', to: '/services/ai-media-creative', cta: 'Explore media & marketing' },
    { icon: Users, title: 'HR Solutions & Services', desc: 'Recruitment, staffing, payroll administration and HR systems.', to: '/services/hr-solutions', cta: 'Explore HR services' },
    { icon: BookOpen, title: 'EdTech Products & Solutions', desc: 'LMS, school ERP, LearnX and EduAiTutors.', to: '/services/edtech', cta: 'Explore EdTech' },
    { icon: BookOpen, title: 'Glossary', desc: 'Plain-English definitions of BPO, RPO, BOT, ATS, HRMS and other terms.', to: '/resources/glossary', cta: 'Read the glossary' },
    { icon: Briefcase, title: 'Careers', desc: 'Open roles and life at KAM Global AI.', to: '/careers', cta: 'See careers' },
];

const PublishedFiles = () => {
    const [items, setItems] = useState([]);

    useEffect(() => {
        let live = true;
        request('/api/resources')
            .then((res) => {
                if (!live) return;
                const files = (res.data || []).filter((item) => {
                    const title = String(item.title || '').toLowerCase();
                    const name = String(item.originalName || '').toLowerCase();
                    return !title.includes('company profile') && !name.includes('company_profile');
                });
                setItems(files);
            })
            .catch(() => {});
        return () => { live = false; };
    }, []);

    if (!items.length) return null;

    return (
        <Section
            id="downloads"
            tone="white"
            eyebrow="From the team"
            title="Files You Can Download"
            intro="Guides and documents published by our team."
        >
            <ul className="res-files">
                {items.map((item) => (
                    <li key={item.id}>
                        <FileDown size={20} aria-hidden="true" />
                        <div>
                            <strong>{item.title}</strong>
                            <span>{item.category}</span>
                            <p>{item.summary}</p>
                        </div>
                        {item.fileUrl && (
                            <a className="pg-btn pg-btn--navy" href={apiUrl(item.fileUrl)} target="_blank" rel="noopener noreferrer">
                                Open file
                            </a>
                        )}
                    </li>
                ))}
            </ul>
        </Section>
    );
};

const PublishedArticles = () => {
    const [items, setItems] = useState([]);

    useEffect(() => {
        let live = true;
        request('/api/posts')
            .then((res) => { if (live) setItems(res.data || []); })
            .catch(() => {});
        return () => { live = false; };
    }, []);

    if (!items.length) return null;

    return (
        <Section id="articles" tone="soft" eyebrow="From marketing" title="Articles" intro="Notes published by the marketing team.">
            <ul className="res-files">
                {items.map((item) => (
                    <li key={item.id}>
                        <div>
                            <strong>{item.title}</strong>
                            <p>{item.summary}</p>
                        </div>
                        <Link className="pg-btn pg-btn--navy" to={`/resources/articles/${item.slug}`}>Read article</Link>
                    </li>
                ))}
            </ul>
        </Section>
    );
};

const Resources = () => (
    <div className="pg-page">
        <Seo
            title="Resources & Case Studies | KAM Global AI"
            description="Download the KAM Global AI company profile and explore case studies, services and product information."
            path="/resources"
            crumbs={[{ label: 'Home', to: '/' }, { label: 'Resources', to: '/resources' }]}
        />

        <PageHero
            crumbs={[{ label: 'Home', to: '/' }, { label: 'Resources' }]}
            eyebrow="Resources"
            title="Ideas and Resources for Better Delivery Decisions"
            sub="Company profile, project stories and capability pages to help you understand how we work."
            body="Start with the company profile PDF, then explore case studies and service pages. Internal products are labelled clearly and are not presented as client engagements."
            primary={{ label: 'Download Company Profile', to: '#company-profile' }}
            secondary={{ label: 'Contact Our Team', to: contactLink('General Enquiry') }}
            image="/images/pages/pg-resources-hero.webp"
            imageAlt="Editorial-style professional workspace with notebook, laptop, and architecture sketches"
        />

        <Section
            id="company-profile"
            tone="cream"
            eyebrow="Company Profile"
            title="KAM Global Group Company Profile"
            intro="The official overview of who we are, our five service divisions, delivery hubs and engagement models."
        >
            <div className="res-files">
                <li>
                    <FileDown size={20} aria-hidden="true" />
                    <div>
                        <strong>KAM Global Groups Company Profile (V3)</strong>
                        <span>Document</span>
                        <p>Technology That Moves Business Forward — five divisions, global delivery model, and how we engage.</p>
                    </div>
                    <a
                        className="pg-btn pg-btn--navy"
                        href={COMPANY_PROFILE_PDF}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                    >
                        View / Download PDF
                    </a>
                </li>
            </div>
        </Section>

        <Section
            id="case-studies"
            tone="white"
            eyebrow="Case Studies"
            title="Work, Context and Lessons"
            intro="We start with our own products and add customer work only where permission exists. Each story explains the challenge, approach and verified outcomes."
            cta={{ label: 'View All Case Studies', to: '/resources/case-studies' }}
        >
            <CardGrid cols={3} items={caseStudies} />
        </Section>

        <PublishedFiles />
        <PublishedArticles />

        <Section
            id="capabilities"
            tone="soft"
            eyebrow="Explore further"
            title="Understand Our Capabilities"
            intro="Start with the area you need. Each page explains what we offer and how to begin."
        >
            <CardGrid cols={3} variant="compact" items={profile} />
        </Section>

        <CtaBand
            title="Looking for Something Specific?"
            text="Tell us what you need — a capability overview, a product demo, or a project discussion."
            primary={{ label: 'Contact Our Team', to: contactLink('General Enquiry') }}
            secondary={{ label: 'Explore Services', to: '/services' }}
        />
    </div>
);

export default Resources;
