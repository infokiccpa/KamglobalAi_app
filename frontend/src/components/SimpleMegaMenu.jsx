import MegaStagePanel from './mega-menu/MegaStagePanel';

const SimpleMegaMenu = ({ link, onNavigate }) => {
    const { intro, feature, items, more, quickLinks } = link;

    const stageItems = [
        ...items.map((item) => ({
            id: item.path || item.name,
            title: item.name,
            desc: item.desc || feature?.text || '',
            path: item.path,
            icon: item.icon,
            badge: item.badge,
            tags: item.points?.length
                ? item.points
                : (quickLinks || []).slice(0, 3).map((q) => q.label),
            cta: { label: 'Open', to: item.path },
            secondary: feature?.cta
                ? { label: feature.cta.label, to: feature.cta.to }
                : undefined,
            onNavigate,
        })),
        ...(more
            ? [
                  {
                      id: `more-${more.to}`,
                      title: more.label,
                      desc: `${more.total} total options across this menu.`,
                      path: more.to,
                      tags: more.names?.slice(0, 3) || [],
                      cta: { label: more.label, to: more.to },
                      secondary: feature?.cta
                          ? { label: feature.cta.label, to: feature.cta.to }
                          : undefined,
                      onNavigate,
                  },
              ]
            : []),
    ];

    return (
        <MegaStagePanel
            className="sh-panel--simple"
            items={stageItems}
            foot={{ label: intro.cta.label, to: intro.cta.to, onNavigate }}
        />
    );
};

export default SimpleMegaMenu;
