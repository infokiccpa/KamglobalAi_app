import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

const SimpleMegaMenu = ({ link, onNavigate }) => {
    const { intro, feature, items, more } = link;
    const duo = items.length <= 2;

    return (
        <div className={`sh-container sh-simple-drop${duo ? ' sh-simple-drop--duo' : ''}`}>
            <div className="sh-simple-toolbar">
                <div className="sh-simple-toolbar-copy">
                    {intro.eyebrow && <span className="sh-mega-eyebrow">{intro.eyebrow}</span>}
                    <h3>{intro.title}</h3>
                </div>
                <div className="sh-simple-toolbar-actions">
                    <Link to={intro.cta.to} className="sh-simple-link" onClick={onNavigate}>
                        {intro.cta.label}
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    {feature?.cta && (
                        <Link to={feature.cta.to} className="sh-simple-cta" onClick={onNavigate}>
                            {feature.cta.label}
                            <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    )}
                </div>
            </div>

            <ul className={`sh-simple-grid${duo ? ' is-duo' : ''}`}>
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <li key={item.path || item.name}>
                            <Link to={item.path} className="sh-simple-card" onClick={onNavigate}>
                                {Icon && (
                                    <span className="sh-simple-icon" aria-hidden="true">
                                        <Icon size={18} strokeWidth={1.75} />
                                    </span>
                                )}
                                <span className="sh-simple-text">
                                    <strong>
                                        {item.name}
                                        {item.badge && <span className="sh-badge">{item.badge}</span>}
                                    </strong>
                                    {item.desc && <small>{item.desc}</small>}
                                </span>
                                <ArrowUpRight size={15} className="sh-simple-arrow" aria-hidden="true" />
                            </Link>
                        </li>
                    );
                })}
                {more && (
                    <li>
                        <Link to={more.to} className="sh-simple-card sh-simple-card--more" onClick={onNavigate}>
                            <span className="sh-simple-text">
                                <strong>{more.label}</strong>
                                <small>{more.total} industries total</small>
                            </span>
                            <ArrowRight size={15} className="sh-simple-arrow" aria-hidden="true" />
                        </Link>
                    </li>
                )}
            </ul>
        </div>
    );
};

export default SimpleMegaMenu;
