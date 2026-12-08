import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const MobileServicesMenu = ({ divisions, onNavigate }) => (
    <div className="sh-svc-mobile">
        <ul className="sh-svc-mobile-list">
            {divisions.map((division) => {
                const Icon = division.icon;
                return (
                    <li key={division.id}>
                        <Link
                            to={division.viewAllRoute}
                            className="sh-svc-mobile-link"
                            onClick={onNavigate}
                        >
                            <span className="sh-svc-mobile-icon" aria-hidden="true">
                                <Icon size={16} strokeWidth={1.9} />
                            </span>
                            <span className="sh-svc-mobile-text">
                                <strong>{division.title}</strong>
                                <small>{division.viewAllLabel}</small>
                            </span>
                            <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                    </li>
                );
            })}
        </ul>
    </div>
);

export default MobileServicesMenu;
