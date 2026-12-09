import { useParams } from 'react-router-dom';
import {
    Seo,
    PageHero,
    Section,
    Split,
    CardGrid,
    Steps,
    ChipList,
    CtaBand,
} from '../components/page/PageKit';
import { softwareSchema } from '../lib/schema';
import { getProduct, PRODUCT_GETTING_STARTED } from '../data/products';
import { demoLink, contactLink } from '../data/links';
import NotFound from './NotFound';

const ProductDetail = () => {
    const { slug } = useParams();
    const product = getProduct(slug);
    if (!product?.hero) return <NotFound />;

    const crumbs = [
        { label: 'Home', to: '/' },
        { label: 'Products', to: '/products' },
        { label: product.name, to: product.to },
    ];
    return (
        <div className="pg-page">
            <Seo title={product.seo.title} description={product.seo.description} path={product.to} crumbs={crumbs} schema={softwareSchema({ name: product.name, description: product.seo.description, path: product.to })} />

            <PageHero
                crumbs={[crumbs[0], crumbs[1], { label: product.name }]}
                eyebrow={`${product.name} · ${product.status}`}
                title={product.hero.title}
                sub={product.hero.sub}
                body={product.hero.body}
                primary={{ label: 'Request a Product Demo', to: demoLink(product.name) }}
                secondary={product.external ? { label: `Visit ${product.name}`, to: product.external } : { label: 'All Products', to: '/products' }}
                image={product.image}
                imageAlt={product.alt}
            />

            <Split
                id="overview"
                tone="cream"
                eyebrow="Overview"
                title="What the Product Helps You Do"
                image={product.overviewImage || product.image}
                imageAlt={product.overviewAlt || ''}
                reverse
                cta={{ label: 'Explore Product Details', to: '#capabilities' }}
            >
                <p>{product.overview.text}</p>
                {product.overview.method && (
                    <ol className="pg-method" aria-label={`${product.name} learning cycle`}>
                        {product.overview.method.map((m, i) => (
                            <li key={m}>
                                <span>{i + 1}</span>
                                {m}
                            </li>
                        ))}
                    </ol>
                )}
                {product.overview.grades && (
                    <ul className="pg-grades" aria-label="Grade coverage">
                        {product.overview.grades.map((g) => (
                            <li key={g.title}>
                                <strong>{g.title}</strong>
                                <span>{g.desc}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </Split>

            <Section
                id="capabilities"
                tone="white"
                eyebrow="Key Capabilities"
                title="What You Can Run"
                intro="Capabilities below are the ones we usually walk through first. Enabled modules depend on your deployment."
            >
                <CardGrid cols={product.capabilities.length > 4 ? 4 : product.capabilities.length} items={product.capabilities} />
                {product.programs?.length > 0 && (
                    <div className="pg-stack-top pg-center">
                        <ChipList items={product.programs} label="Programmes" />
                    </div>
                )}
            </Section>

            <Section
                id="who-it-is-for"
                tone="cream"
                eyebrow="Who It Is For"
                title="Primary Users"
                intro="Role access and integrations are confirmed for your setup during a walkthrough."
            >
                <CardGrid cols={Math.min(4, product.audience.length)} variant="compact" items={product.audience} />
            </Section>

            <Section
                id="getting-started"
                tone="white"
                eyebrow="Next Step"
                title="Book a Walkthrough"
                intro="Share who will use it, what must go live first, and any systems it should connect to."
                cta={{ label: 'Request a Product Demo', to: demoLink(product.name) }}
            >
                <Steps steps={PRODUCT_GETTING_STARTED} label="Getting started" />
            </Section>

            <CtaBand
                title={`Talk to us about ${product.name}`}
                text="Tell us who will use it and what must go live first — we will route you to the right product conversation."
                primary={{ label: 'Contact Us', to: contactLink(product.name, 'Product Demo') }}
                secondary={product.external ? { label: `Visit ${product.name}`, to: product.external } : { label: 'All products', to: '/products' }}
            />
        </div>
    );
};

export default ProductDetail;
