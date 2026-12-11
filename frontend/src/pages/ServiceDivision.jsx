import { Navigate, useParams } from 'react-router-dom';
import { findDivision } from '../data/services/catalog';
import { legacyServiceTarget } from '../data/services/legacyPaths';
import { contactLink } from '../data/links';
import { products } from '../data/products';
import {
    CardGrid,
    CtaBand,
    Notice,
    Section,
    Seo,
    Faq,
} from '../components/page/PageKit';
import { DIVISION_FAQS } from '../data/marketingFaqs';
import DivisionBanner from '../components/services/DivisionBanner';
import ServiceStackExplorer from '../components/services/ServiceStackExplorer';
import NotFound from './NotFound';
import AudiencePaths from '../components/page/AudiencePaths';
import DualAudienceCta from '../components/page/DualAudienceCta';
import './ServicePages.css';

const ServiceDivision = () => {
    const { divisionId } = useParams();
    const legacy = legacyServiceTarget(`/services/${divisionId}`);
    if (legacy) return <Navigate to={legacy} replace />;
    const division = findDivision(divisionId);
    if (!division) return <NotFound />;

    const crumbs = [
        { label: 'Home', to: '/' },
        { label: 'Services', to: '/services' },
        { label: division.title },
    ];
    const featuredProducts = division.id === 'edtech'
        ? products.filter((product) => product.slug === 'learnx' || product.slug === 'eduaitutors')
        : [];

    return (
        <div className="pg-page">
            <Seo
                title={`${division.title} | KAM Global AI`}
                description={division.summary}
                path={`/services/${division.id}`}
                crumbs={crumbs}
            />
            <DivisionBanner
                division={division}
                crumbs={crumbs}
                primary={{ label: 'Enquire about this division', to: contactLink(division.title, division.enquiryType) }}
                secondary={{ label: 'All services', to: '/services' }}
            />
            {division.id === 'business-outsourcing' || division.id === 'hr-solutions' ? (
                <DualAudienceCta
                    subject={division.title}
                    enquiryType={division.enquiryType}
                    businessTo={`/services/${division.id}/${division.categories[0]?.id || ''}?for=business`}
                    careerTo={
                        division.id === 'hr-solutions'
                            ? `/services/${division.id}/${division.categories[0]?.id || ''}?for=talent`
                            : '/careers'
                    }
                    businessLabel={
                        division.id === 'hr-solutions'
                            ? 'Discuss Your HR Requirements'
                            : 'Discuss Your Outsourcing Requirements'
                    }
                    businessHint={
                        division.id === 'hr-solutions'
                            ? 'For Companies, Employers & Decision-Makers'
                            : 'Corporate / Business Enquiry'
                    }
                    careerLabel={
                        division.id === 'hr-solutions'
                            ? 'Apply for Jobs / Join Our Talent Pool'
                            : 'Explore Career Opportunities'
                    }
                    careerHint={
                        division.id === 'hr-solutions'
                            ? 'For Individuals & Job Seekers'
                            : 'Job Seeker'
                    }
                />
            ) : (
                <AudiencePaths subject={division.title} enquiryType={division.enquiryType} work={division.title} />
            )}
            {featuredProducts.length > 0 && (
                <Section id="products" tone="white" eyebrow="Our products" title="Education products we operate" align="left">
                    <CardGrid
                        cols={2}
                        items={featuredProducts.map((product) => ({
                            title: product.slug === 'learnx' ? 'LearnX.school' : product.name,
                            desc: product.cardDesc,
                            image: product.image,
                            alt: product.alt,
                            tag: 'Product',
                            to: product.to,
                            cta: 'View product',
                        }))}
                    />
                </Section>
            )}
            <Section
                id="categories"
                tone={featuredProducts.length ? 'soft' : 'white'}
                eyebrow="Categories"
                title="Services in this division"
                intro={division.summary}
                align="left"
            >
                <ServiceStackExplorer
                    items={division.categories.map((category) => {
                        const capabilities = category.groups?.flatMap((group) => group.items) || category.capabilities || [];
                        return {
                            key: category.id,
                            title: category.title,
                            desc: category.summary,
                            icon: category.icon || division.icon,
                            tag: division.title,
                            to: `/services/${division.id}/${category.id}`,
                            cta: 'Open service page',
                            secondaryTo: contactLink(category.title, division.enquiryType),
                            secondaryCta: 'Plan with KAM',
                            points: capabilities.slice(0, 3),
                            capabilities,
                            note: category.note,
                        };
                    })}
                />
            </Section>
            {DIVISION_FAQS[division.id]?.length > 0 && (
                <Section
                    id="faq"
                    tone="white"
                    eyebrow="FAQ"
                    title={`Frequently asked questions about ${division.title}`}
                    intro="Common questions businesses ask before getting started."
                    align="left"
                >
                    <Faq items={DIVISION_FAQS[division.id]} />
                </Section>
            )}
            <CtaBand
                title={`Discuss ${division.title}`}
                text="Use the contact form and name this division. A person reviews the enquiry before anyone replies."
                primary={{ label: 'Plan with KAM', to: contactLink(division.title, division.enquiryType) }}
            />
            {division.id === 'hr-solutions' && (
                <Section tone="white" align="left">
                    <Notice title="Two clear paths">
                        Companies use HR Solutions to hire and manage workforce needs. Individuals looking for a role should use Careers or the Apply path on each HR service page.
                    </Notice>
                </Section>
            )}
        </div>
    );
};

export default ServiceDivision;
