import MegaStagePanel from '../mega-menu/MegaStagePanel';

const brandMark = (name) => {
    const clean = String(name || '').replace(/[^A-Za-z0-9]/g, ' ').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase() || 'AI';
};

const ProductsMegaMenu = ({ link, onNavigate }) => {
    const { intro, feature, items } = link;

    const stageItems = items.map((item) => ({
        id: item.path,
        title: item.name,
        desc: item.desc,
        path: item.path,
        mark: brandMark(item.name),
        badge: item.badge,
        tags: [item.badge, item.domain].filter(Boolean),
        cta: { label: 'View product', to: item.path },
        secondary: item.site
            ? { label: item.domain, to: item.site, external: true }
            : feature?.cta
              ? { label: feature.cta.label, to: feature.cta.to }
              : undefined,
        onNavigate,
    }));

    return (
        <MegaStagePanel
            className="sh-panel--products"
            items={stageItems}
            foot={{ label: intro.cta.label, to: intro.cta.to, onNavigate }}
            footSecondary={
                feature?.cta
                    ? { label: feature.cta.label, to: feature.cta.to, onNavigate }
                    : undefined
            }
        />
    );
};

export default ProductsMegaMenu;
