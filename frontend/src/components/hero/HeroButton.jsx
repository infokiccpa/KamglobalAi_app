import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/** Reusable enterprise CTA button for hero and banner sections. */
const HeroButton = ({ to, variant = 'primary', icon: Icon, children }) => (
    <Link to={to} className={`hx-btn hx-btn--${variant}`}>
        {Icon && <Icon size={17} strokeWidth={1.9} aria-hidden="true" />}
        <span>{children}</span>
        <ArrowRight size={17} strokeWidth={2} className="hx-btn-arrow" aria-hidden="true" />
    </Link>
);

export default HeroButton;

