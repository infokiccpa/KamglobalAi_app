import { useState } from 'react';
import {
    CtaBand,
    Faq,
    PageHero,
    Section,
    Seo,
} from '../components/page/PageKit';
import { ALL_FAQS, FAQ_CATEGORIES, FAQ_PAGE_META } from '../data/marketingFaqs';

const FAQ = () => {
    const [activeCategory, setActiveCategory] = useState('all');

    const visibleCategories = activeCategory === 'all'
        ? FAQ_CATEGORIES
        : FAQ_CATEGORIES.filter((cat) => cat.id === activeCategory);

    return (
        <div className="pg">
            <Seo
                title="FAQ — Outsourcing, IT, HR & AI Services | KAM Global AI"
                description="Frequently asked questions about KAM Global AI's BPO, customer support, IT and software outsourcing, HR and payroll, and AI-powered digital marketing services."
                path="/faq"
            />

            <PageHero
                eyebrow="FAQ"
                title={FAQ_PAGE_META.title}
                subtitle={FAQ_PAGE_META.intro}
                crumbs={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]}
                primary={{ label: FAQ_PAGE_META.ctaLabel, to: '/contact' }}
                secondary={{ label: 'Explore Services', to: '/services' }}
            />

            <Section tone="white" align="left">
                <div
                    role="tablist"
                    aria-label="Filter FAQs by topic"
                    style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        marginBottom: '28px',
                    }}
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeCategory === 'all'}
                        onClick={() => setActiveCategory('all')}
                        style={{
                            padding: '8px 16px',
                            borderRadius: '999px',
                            border: activeCategory === 'all' ? '1px solid #0c213d' : '1px solid rgba(12, 33, 61, 0.16)',
                            background: activeCategory === 'all' ? '#0c213d' : '#fff',
                            color: activeCategory === 'all' ? '#fff' : '#0c213d',
                            fontSize: '13px',
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        All Topics ({ALL_FAQS.length})
                    </button>
                    {FAQ_CATEGORIES.map((category) => {
                        const isActive = activeCategory === category.id;
                        return (
                            <button
                                key={category.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveCategory(category.id)}
                                style={{
                                    padding: '8px 16px',
                                    borderRadius: '999px',
                                    border: isActive ? '1px solid #0c213d' : '1px solid rgba(12, 33, 61, 0.16)',
                                    background: isActive ? '#0c213d' : '#fff',
                                    color: isActive ? '#fff' : '#0c213d',
                                    fontSize: '13px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                {category.title} ({category.items.length})
                            </button>
                        );
                    })}
                </div>

                <div style={{ display: 'grid', gap: '40px' }}>
                    {visibleCategories.map((category) => (
                        <div key={category.id} id={category.id}>
                            <h2
                                style={{
                                    margin: '0 0 16px',
                                    color: '#0c213d',
                                    fontSize: 'clamp(1.25rem, 2vw, 1.55rem)',
                                    fontWeight: 700,
                                    letterSpacing: '-0.02em',
                                }}
                            >
                                {category.title}
                            </h2>
                            <Faq items={category.items} />
                        </div>
                    ))}
                </div>
            </Section>

            <CtaBand
                eyebrow="Still have questions?"
                title={FAQ_PAGE_META.ctaTitle}
                text={FAQ_PAGE_META.ctaText}
                primary={{ label: FAQ_PAGE_META.ctaLabel, to: '/contact' }}
                secondary={{ label: 'Explore Services', to: '/services' }}
            />
        </div>
    );
};

export default FAQ;
