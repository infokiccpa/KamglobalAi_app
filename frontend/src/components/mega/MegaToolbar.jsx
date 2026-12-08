import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const MegaToolbar = ({
    eyebrow,
    title,
    lead,
    primary,
    secondary,
    onNavigate,
    className = '',
}) => (
    <div className={`sh-shell-toolbar${className ? ` ${className}` : ''}`}>
        <div className="sh-shell-toolbar-copy">
            {eyebrow && <span className="sh-mega-eyebrow">{eyebrow}</span>}
            {title && <h3 className="sh-shell-title">{title}</h3>}
            {lead && <p className="sh-shell-lead">{lead}</p>}
        </div>
        {(primary || secondary) && (
            <div className="sh-shell-toolbar-actions">
                {primary && (
                    <Link to={primary.to} className="sh-shell-link" onClick={onNavigate}>
                        {primary.label}
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                )}
                {secondary && (
                    <Link to={secondary.to} className="sh-shell-cta" onClick={onNavigate}>
                        {secondary.label}
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                )}
            </div>
        )}
    </div>
);

export default MegaToolbar;
