import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronRight, MessageSquareText } from 'lucide-react';
import { featuredServices } from '../../data/serviceCatalog';
import { proposalLink } from '../../data/links';

const panelServices = (division) => {
    const featured = featuredServices(division);
    if (featured.length >= 4) return featured.slice(0, 6);
    return division.services.slice(0, 6);
};

const ServicesMegaMenu = ({ divisions, onNavigate }) => {
    const baseId = useId();
    const [activeId, setActiveId] = useState(divisions[0]?.id);
    const active = useMemo(
        () => divisions.find((d) => d.id === activeId) || divisions[0],
        [activeId, divisions],
    );

    useEffect(() => {
        if (!divisions.some((d) => d.id === activeId) && divisions[0]) {
            setActiveId(divisions[0].id);
        }
    }, [activeId, divisions]);

    if (!active) return null;

    const ActiveIcon = active.icon;
    const services = panelServices(active);
    const tablistId = `${baseId}-tabs`;
    const panelId = `${baseId}-panel`;

    return (
        <div className="sh-container sh-mega-inner sh-mega-inner--tabs sh-svc-tabs">
            <div className="sh-mega-tabs">
                <p className="sh-svc-rail-label">Service divisions</p>
                <div
                    className="sh-mega-tablist"
                    role="tablist"
                    aria-label="Service divisions"
                    id={tablistId}
                    aria-orientation="vertical"
                    onKeyDown={(event) => {
                        const index = divisions.findIndex((d) => d.id === active.id);
                        if (index < 0) return;
                        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
                            event.preventDefault();
                            setActiveId(divisions[(index + 1) % divisions.length].id);
                        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
                            event.preventDefault();
                            setActiveId(divisions[(index - 1 + divisions.length) % divisions.length].id);
                        } else if (event.key === 'Home') {
                            event.preventDefault();
                            setActiveId(divisions[0].id);
                        } else if (event.key === 'End') {
                            event.preventDefault();
                            setActiveId(divisions[divisions.length - 1].id);
                        }
                    }}
                >
                    {divisions.map((division) => {
                        const Icon = division.icon;
                        const selected = division.id === active.id;
                        return (
                            <button
                                key={division.id}
                                type="button"
                                role="tab"
                                id={`${baseId}-tab-${division.id}`}
                                aria-selected={selected}
                                aria-controls={panelId}
                                tabIndex={selected ? 0 : -1}
                                className={`sh-mega-tab${selected ? ' is-active' : ''}`}
                                onMouseEnter={() => setActiveId(division.id)}
                                onFocus={() => setActiveId(division.id)}
                                onClick={() => setActiveId(division.id)}
                            >
                                <span className="sh-mega-tab-icon" aria-hidden="true">
                                    <Icon size={18} strokeWidth={1.75} />
                                </span>
                                <span className="sh-mega-tab-text">
                                    <strong>{division.title}</strong>
                                    <small>{division.shortDescription}</small>
                                </span>
                                <ChevronRight size={16} className="sh-mega-tab-caret" aria-hidden="true" />
                            </button>
                        );
                    })}
                </div>
            </div>

            <div
                className="sh-mega-panel"
                role="tabpanel"
                id={panelId}
                aria-labelledby={`${baseId}-tab-${active.id}`}
            >
                <div className="sh-mega-panel-head">
                    <div>
                        <span className="sh-mega-eyebrow">Selected division</span>
                        <h3 className="sh-mega-title">{active.title}</h3>
                    </div>
                    <Link to={active.viewAllRoute} className="sh-mega-panel-cta" onClick={onNavigate}>
                        {active.viewAllLabel}
                        <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                </div>

                <ul className="sh-mega-grid sh-mega-grid--single sh-svc-panel-grid">
                    {services.map((service) => {
                        const Icon = service.icon || ActiveIcon;
                        return (
                            <li key={service.id}>
                                <Link
                                    to={service.route}
                                    className="sh-mega-link"
                                    onClick={onNavigate}
                                >
                                    <span className="sh-mega-icon" aria-hidden="true">
                                        <Icon size={17} strokeWidth={1.75} />
                                    </span>
                                    <span className="sh-mega-link-text">
                                        <span className="sh-mega-link-title">
                                            {service.title}
                                            {service.badge && <span className="sh-badge">{service.badge}</span>}
                                        </span>
                                        {service.description && (
                                            <span className="sh-mega-link-desc">{service.description}</span>
                                        )}
                                    </span>
                                    <ArrowUpRight size={14} className="sh-mega-arrow" aria-hidden="true" />
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <div className="sh-mega-engage">
                    <Link
                        to={active.route}
                        className="sh-mega-engage-label is-link"
                        onClick={onNavigate}
                    >
                        Explore {active.title}
                        <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                </div>
            </div>

            <aside className="sh-mega-feature sh-svc-feature">
                <span className="sh-mega-feature-icon" aria-hidden="true">
                    <MessageSquareText size={20} strokeWidth={1.75} />
                </span>
                <strong className="sh-mega-feature-title">Not sure where to start?</strong>
                <p className="sh-mega-feature-text">
                    Tell us the outcome you need. We will map the right division and reply with clear next steps.
                </p>
                <Link
                    to={proposalLink(`Services — ${active.title}`)}
                    className="sh-mega-feature-cta"
                    onClick={onNavigate}
                >
                    Get a proposal
                    <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link to="/services" className="sh-svc-feature-secondary" onClick={onNavigate}>
                    Browse all services
                </Link>
            </aside>
        </div>
    );
};

export default ServicesMegaMenu;
