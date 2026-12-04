import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

/** Reusable visual storytelling card for primary and supporting hero imagery. */
const HeroVisualCard = ({
    src,
    alt,
    title,
    subtitle,
    to,
    variant = 'supporting',
    width = 1280,
    height = 720,
    priority = false,
}) => {
    const isPrimary = variant === 'primary';

    return (
        <Link to={to} className={`hx-card hx-card--${variant}`}>
            <img
                src={src}
                alt={alt}
                width={width}
                height={height}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : 'auto'}
                decoding="async"
            />
            <div className="hx-card-overlay" aria-hidden="true" />
            <div className="hx-card-caption">
                <div className="hx-card-copy">
                    {isPrimary ? <span className="hx-card-tag">Global Delivery Network</span> : null}
                    <strong className="hx-card-title">{title}</strong>
                    <small className="hx-card-sub">{subtitle}</small>
                </div>
                <span className="hx-card-link" aria-hidden="true">
                    <ArrowUpRight size={15} strokeWidth={2} />
                </span>
            </div>
        </Link>
    );
};

export default HeroVisualCard;

