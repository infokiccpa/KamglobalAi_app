import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AccentTitle, Breadcrumbs } from '../page/PageKit';
import { divisionHeroes } from '../../data/services/divisionHeroes';
import './DivisionBanner.css';

const DivisionBanner = ({
    division,
    crumbs,
    primary,
    secondary,
}) => {
    const hero = divisionHeroes[division.id] || {
        tagline: division.intro,
        image: '/images/hero-generated/hx-main-collab.jpg',
        alt: `${division.title} services`,
        highlights: [],
    };

    return (
        <section className="dv-banner" aria-labelledby="dv-banner-title">
            <div className="container dv-banner-crumbs">
                <Breadcrumbs crumbs={crumbs} />
            </div>

            <div className="dv-banner-shell">
                <div className="dv-banner-copy">
                    <p className="dv-banner-eyebrow">Service division</p>
                    <AccentTitle as="h1" id="dv-banner-title" title={division.title} />
                    <p className="dv-banner-tagline">{hero.tagline}</p>

                    {hero.highlights?.length > 0 && (
                        <ul className="dv-banner-points" aria-label="Key outcomes">
                            {hero.highlights.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <li key={item.label}>
                                        <span className="dv-banner-point-icon" aria-hidden="true">
                                            <Icon size={22} strokeWidth={1.8} />
                                        </span>
                                        <span>{item.label}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    <div className="dv-banner-actions">
                        {primary && (
                            <Link to={primary.to} className="dv-banner-btn dv-banner-btn--primary">
                                {primary.label} <ArrowRight size={16} aria-hidden="true" />
                            </Link>
                        )}
                        {secondary && (
                            <Link to={secondary.to} className="dv-banner-btn dv-banner-btn--ghost">
                                {secondary.label} <ArrowRight size={16} aria-hidden="true" />
                            </Link>
                        )}
                    </div>
                </div>

                <div className="dv-banner-visual">
                    <img
                        src={hero.image}
                        alt={hero.alt}
                        width={1200}
                        height={800}
                        loading="eager"
                        decoding="async"
                    />
                    <div className="dv-banner-visual-shade" aria-hidden="true" />
                </div>
            </div>
        </section>
    );
};

export default DivisionBanner;
