import { Link, useParams } from 'react-router-dom';
import { categoryCapabilities, findCategory } from '../data/services/catalog';
import { resolveCategoryBanner } from '../data/services/divisionScenes';
import { contactLink } from '../data/links';
import {
    CheckList,
    CtaBand,
    Faq,
    Notice,
    PageHero,
    Section,
    Seo,
    Split,
    Steps,
} from '../components/page/PageKit';
import NotFound from './NotFound';
import AudiencePaths from '../components/page/AudiencePaths';
import DualAudienceService, { isDualAudienceDivision } from '../components/services/DualAudienceService';
import './ServicePages.css';

const defaultApproach = [
    { title: 'Confirm the need', desc: 'We match the request to this service and say if it is a fit.' },
    { title: 'Write the scope', desc: 'Capabilities, deliverables and responsibilities are listed before work starts.' },
    { title: 'Deliver and review', desc: 'Work proceeds in the engagement model you agree, with reviews you can follow.' },
    { title: 'Hand over', desc: 'You receive the agreed outputs, access and notes.' },
];

const ServiceCategory = () => {
    const { divisionId, categoryId } = useParams();
    const match = findCategory(divisionId, categoryId);
    if (!match) return <NotFound />;
    const { division, category } = match;
    const page = category.page;
    const capabilities = categoryCapabilities(category);
    const path = `/services/${division.id}/${category.id}`;
    const enquire = contactLink(category.title, division.enquiryType);
    const crumbs = [
        { label: 'Home', to: '/' },
        { label: 'Services', to: '/services' },
        { label: division.title, to: `/services/${division.id}` },
        { label: category.title },
    ];
    const dual = isDualAudienceDivision(division.id);
    const banner = resolveCategoryBanner(division.id, category);

    const faqs = page?.faqs || [
        {
            q: `What does ${category.title} include?`,
            a: `${category.summary} The capability list on this page is the menu of work we can scope. A proposal states which items are included.`,
        },
        {
            q: 'How do we engage?',
            a: 'As a defined project, a dedicated team, managed support, or build-operate-transfer when that model fits. The choice is made during scoping.',
        },
        {
            q: 'What do we receive?',
            a: 'The deliverables named in the agreement. Typical outputs are a written scope, the work itself, and notes or access needed to run it.',
        },
    ];

    if (dual) {
        return (
            <div className="pg-page">
                <Seo
                    title={`${category.title} | ${division.title} | KAM Global AI`}
                    description={page?.heroBody || category.summary}
                    path={path}
                    crumbs={crumbs}
                />
                <DualAudienceService
                    division={division}
                    category={category}
                    capabilities={capabilities}
                    crumbs={crumbs}
                    banner={banner}
                />
                <Section id="faq" tone="soft" eyebrow="Questions" title="Frequently asked questions" align="left">
                    <Faq items={faqs} />
                </Section>
                <CtaBand
                    title="Looking for more options?"
                    text="Companies use the form above to enquire. Job seekers can continue on Careers or browse other services in this division."
                    primary={{ label: 'All services in this division', to: `/services/${division.id}` }}
                    secondary={{ label: 'Open Careers', to: '/careers' }}
                />
            </div>
        );
    }

    if (page) {
        return (
            <div className="pg-page">
                <Seo
                    title={`${category.title} | ${division.title} | KAM Global AI`}
                    description={page.heroBody || category.summary}
                    path={path}
                    crumbs={crumbs}
                />
                <PageHero
                    crumbs={crumbs}
                    eyebrow={division.title}
                    title={category.title}
                    sub={page.heroSub || category.summary}
                    body={page.heroBody}
                    primary={{ label: page.ctaLabel || 'Enquire about this service', to: enquire }}
                    secondary={{ label: division.title, to: `/services/${division.id}` }}
                    image={page.image || banner?.image}
                    imageAlt={page.imageAlt || banner?.alt || category.title}
                />

                {page.intro && (
                    <Split
                        id="overview"
                        tone="cream"
                        eyebrow="Overview"
                        title={page.overviewTitle || category.title}
                        image={page.splitImage || page.image || banner?.image}
                        imageAlt={page.splitImageAlt || page.imageAlt || banner?.alt || ''}
                        reverse
                    >
                        {(Array.isArray(page.intro) ? page.intro : [page.intro]).map((paragraph) => (
                            <p key={paragraph.slice(0, 56)}>{paragraph}</p>
                        ))}
                    </Split>
                )}

                {page.gallery?.length > 0 && (
                    <Section
                        id="visuals"
                        tone="white"
                        eyebrow={page.galleryEyebrow || 'In practice'}
                        title={page.galleryTitle || 'How this work looks in the field'}
                        align="left"
                    >
                        <div className="sv-gallery" role="list">
                            {page.gallery.map((item) => (
                                <figure key={item.src} className="sv-gallery-item" role="listitem">
                                    <img src={item.src} alt={item.alt || ''} loading="lazy" width="1024" height="640" />
                                    {item.caption && <figcaption>{item.caption}</figcaption>}
                                </figure>
                            ))}
                        </div>
                    </Section>
                )}

                <AudiencePaths subject={category.title} enquiryType={division.enquiryType} work={category.title} />

                {(page.midTitle || page.midBody) && (
                    <Split
                        id="focus"
                        tone="cream"
                        eyebrow={page.midEyebrow || 'Focus'}
                        title={page.midTitle || category.title}
                        image={page.midImage || page.splitImage || page.image || banner?.image}
                        imageAlt={page.midImageAlt || page.splitImageAlt || page.imageAlt || banner?.alt || ''}
                    >
                        {(Array.isArray(page.midBody) ? page.midBody : [page.midBody]).filter(Boolean).map((paragraph) => (
                            <p key={paragraph.slice(0, 56)}>{paragraph}</p>
                        ))}
                    </Split>
                )}

                <Section id="faq" tone="soft" eyebrow="Questions" title="Frequently asked questions" align="left">
                    <Faq items={faqs} />
                </Section>

                <CtaBand
                    title={page.ctaTitle || 'Enquire about this service'}
                    text={page.ctaText || 'The button opens the contact form with this service named. The enquiry is received only after the form is submitted successfully.'}
                    primary={{ label: page.ctaLabel || 'Discuss your project', to: enquire }}
                    secondary={{ label: 'Explore engagement options', to: '/engagement-models' }}
                />
            </div>
        );
    }

    return (
        <div className="pg-page">
            <Seo
                title={`${category.title} | ${division.title} | KAM Global AI`}
                description={category.summary}
                path={path}
                crumbs={crumbs}
            />
            <PageHero
                crumbs={crumbs}
                eyebrow={division.title}
                title={category.title}
                sub={category.summary}
                primary={{ label: 'Enquire about this service', to: enquire }}
                secondary={{ label: division.title, to: `/services/${division.id}` }}
                image={banner?.image}
                imageAlt={banner?.alt || category.title}
            />
            <AudiencePaths subject={category.title} enquiryType={division.enquiryType} work={category.title} />
            <Section id="capabilities" tone="white" eyebrow="Capabilities" title="What can be scoped" align="left">
                {category.groups?.length ? (
                    <div className="sv-groups">
                        {category.groups.map((group) => (
                            <section key={group.title}>
                                <h3>{group.title}</h3>
                                <CheckList items={group.items} />
                            </section>
                        ))}
                    </div>
                ) : (
                    <CheckList items={capabilities} />
                )}
                {category.note && <Notice title="Before you rely on this">{category.note}</Notice>}
            </Section>
            <Section id="approach" tone="soft" eyebrow="Approach" title="How this service is delivered" align="left">
                <Steps steps={defaultApproach} />
            </Section>
            <Section id="deliverables" tone="white" eyebrow="Deliverables" title="What a typical engagement produces" align="left">
                <CheckList
                    items={[
                        'A written scope that names the capabilities included',
                        `The ${category.title.toLowerCase()} work described in that scope`,
                        'Notes, access or handover material the agreement includes',
                    ]}
                />
            </Section>
            <Section id="faq" tone="white" eyebrow="Questions" title="About this service" align="left">
                <Faq items={faqs} />
            </Section>
            <CtaBand
                title="Enquire about this service"
                text="The button opens the contact form with this service named. The enquiry is received only after the form is submitted successfully."
                primary={{ label: 'Discuss your project', to: enquire }}
                secondary={{ label: 'Explore engagement options', to: '/engagement-models' }}
            />
            {division.id === 'hr-solutions' && (
                <p className="sv-job-note">
                    This page is for employers. Job applications go through <Link to="/careers">Careers</Link>.
                </p>
            )}
        </div>
    );
};

export default ServiceCategory;
