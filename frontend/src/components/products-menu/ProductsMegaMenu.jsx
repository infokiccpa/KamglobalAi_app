import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

const ProductsMegaMenu = ({ link, onNavigate }) => {
    const { intro, feature, items } = link;

    return (
        <div className="sh-container sh-mega-inner sh-mega-inner--products sh-prod-mega">
            <div className="sh-prod-toolbar">
                <div className="sh-prod-toolbar-copy">
                    <span className="sh-mega-eyebrow">{intro.eyebrow}</span>
                    <h3 className="sh-mega-title">{intro.title}</h3>
                </div>
                <div className="sh-prod-toolbar-actions">
                    <Link to={intro.cta.to} className="sh-prod-toolbar-link" onClick={onNavigate}>
                        {intro.cta.label}
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <Link to={feature.cta.to} className="sh-prod-toolbar-cta" onClick={onNavigate}>
                        {feature.cta.label}
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                </div>
            </div>

            <ul className="sh-prod-cards">
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <li key={item.path} className={`sh-prod-card sh-prod--${item.theme}`}>
                            <div className="sh-prod-window" aria-hidden="true">
                                <div className="sh-prod-bar">
                                    <i /><i /><i />
                                    <em>{item.domain}</em>
                                </div>
                                <div className="sh-prod-preview">
                                    {item.logo ? (
                                        <img src={item.logo} alt="" className="sh-prod-preview-logo" />
                                    ) : (
                                        <span className="sh-prod-preview-icon">
                                            <Icon size={28} strokeWidth={1.6} />
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="sh-prod-body">
                                {!item.logo && (
                                    <span className="sh-prod-icon" aria-hidden="true">
                                        <Icon size={16} strokeWidth={1.75} />
                                    </span>
                                )}
                                <div className="sh-prod-text">
                                    <Link to={item.path} className="sh-prod-name" onClick={onNavigate}>
                                        {item.name}
                                        {item.badge && <span className="sh-prod-live">{item.badge}</span>}
                                    </Link>
                                    <p className="sh-prod-desc">{item.desc}</p>
                                </div>
                            </div>

                            <a
                                href={item.site}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sh-prod-site"
                            >
                                {item.domain}
                                <ArrowUpRight size={13} aria-hidden="true" />
                            </a>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default ProductsMegaMenu;
