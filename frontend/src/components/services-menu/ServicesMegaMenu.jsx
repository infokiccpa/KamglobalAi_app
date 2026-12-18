import MegaStagePanel from '../mega-menu/MegaStagePanel';
import { proposalLink, singleServiceLink } from '../../data/links';

/** Keep mega-menu chips short so they never cut mid-word. */
const shortChip = (title) => {
    const clean = String(title || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const beforeAmp = clean.split(/\s+&\s+/)[0].trim();
    if (beforeAmp.length <= 20) return beforeAmp;
    return clean.split(/\s+/).slice(0, 2).join(' ');
};

const dualActions = (division, onNavigate) => {
    const firstCategory = division.services?.find((s) => !s.badge)?.id
        || division.services?.[0]?.id;
    const businessPath = firstCategory
        ? `/services/${division.id}/${firstCategory}?for=business`
        : division.viewAllRoute;

    if (division.id === 'business-outsourcing') {
        return {
            cta: {
                label: 'Discuss outsourcing',
                to: businessPath,
            },
            secondary: {
                label: 'Explore careers',
                to: '/careers',
            },
            onNavigate,
        };
    }

    if (division.id === 'hr-solutions') {
        return {
            cta: {
                label: 'Discuss HR needs',
                to: businessPath,
            },
            secondary: {
                label: 'Explore careers',
                to: firstCategory
                    ? `/services/${division.id}/${firstCategory}?for=talent`
                    : '/careers',
            },
            onNavigate,
        };
    }

    return {
        cta: { label: 'Explore this division', to: division.viewAllRoute },
        secondary: {
            label: 'Scope with us',
            to: proposalLink(`Services — ${division.title}`),
        },
        onNavigate,
    };
};

const ServicesMegaMenu = ({ divisions, onNavigate }) => {
    const items = divisions.map((division) => ({
        id: division.id,
        title: division.title,
        desc: division.shortDescription,
        path: division.viewAllRoute,
        icon: division.icon,
        tags: (division.services || [])
            .filter((service) => service.featured)
            .slice(0, 3)
            .map((service) => shortChip(service.title))
            .filter(Boolean),
        ...dualActions(division, onNavigate),
    }));

    return (
        <MegaStagePanel
            className="sh-panel--services"
            items={items}
            foot={{ label: 'Browse all services', to: '/services', onNavigate }}
            footSecondary={{
                label: 'Start small: Single/customized service packages',
                to: singleServiceLink(),
                onNavigate,
            }}
        />
    );
};

export default ServicesMegaMenu;
