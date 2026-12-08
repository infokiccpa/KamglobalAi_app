import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const MegaStagePanel = ({
    items = [],
    foot,
    footSecondary,
    className = '',
}) => {
    const [activeId, setActiveId] = useState(items[0]?.id);
    const reduceMotion = useReducedMotion();
    const active = items.find((item) => item.id === activeId) || items[0];
    const activeIndex = Math.max(0, items.findIndex((item) => item.id === active?.id));

    if (!active) return null;

    const ActiveIcon = active.icon;
    const tags = (active.tags || []).slice(0, 3);

    const fade = reduceMotion
        ? { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 } }
        : {
              initial: { opacity: 0, y: 8, filter: 'blur(4px)' },
              animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
              exit: { opacity: 0, y: -6, filter: 'blur(4px)' },
          };

    return (
        <div className={`sh-panel sh-panel--stage ${className}`.trim()}>
            <div className="sh-panel-main">
                <ul className="sh-panel-list">
                    {items.map((item) => {
                        const Icon = item.icon;
                        const selected = item.id === active.id;
                        return (
                            <li key={item.id}>
                                <Link
                                    to={item.path}
                                    className={`sh-panel-item${selected ? ' is-active' : ''}`}
                                    onMouseEnter={() => setActiveId(item.id)}
                                    onFocus={() => setActiveId(item.id)}
                                    onClick={item.onNavigate}
                                >
                                    <span className="sh-panel-item-icon" aria-hidden="true">
                                        {Icon ? (
                                            <Icon size={16} strokeWidth={1.85} />
                                        ) : (
                                            <em>{item.mark || item.title.slice(0, 2).toUpperCase()}</em>
                                        )}
                                    </span>
                                    <span className="sh-panel-item-copy">
                                        <strong>
                                            {item.title}
                                            {item.badge && <span className="sh-panel-badge">{item.badge}</span>}
                                        </strong>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <aside className="sh-panel-stage" aria-live="polite">
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={active.id}
                            className="sh-panel-stage-inner"
                            initial={fade.initial}
                            animate={fade.animate}
                            exit={fade.exit}
                            transition={{ duration: reduceMotion ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <div className="sh-panel-stage-top">
                                <span className="sh-panel-stage-index">
                                    {String(activeIndex + 1).padStart(2, '0')}
                                    <em>/{String(items.length).padStart(2, '0')}</em>
                                </span>
                                <span className="sh-panel-stage-icon" aria-hidden="true">
                                    {ActiveIcon ? (
                                        <ActiveIcon size={18} strokeWidth={1.85} />
                                    ) : (
                                        <em>{active.mark || active.title.slice(0, 2).toUpperCase()}</em>
                                    )}
                                </span>
                            </div>

                            <Link
                                to={active.path}
                                className="sh-panel-stage-title"
                                onClick={active.onNavigate}
                            >
                                {active.title}
                                <ArrowUpRight size={18} aria-hidden="true" />
                            </Link>

                            <p className="sh-panel-stage-copy">{active.desc}</p>

                            <ul className="sh-panel-stage-tags" aria-hidden={tags.length === 0}>
                                {tags.length > 0
                                    ? tags.map((tag, i) => (
                                          <motion.li
                                              key={`${active.id}-${tag}`}
                                              initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
                                              animate={{ opacity: 1, scale: 1 }}
                                              transition={{
                                                  delay: reduceMotion ? 0 : 0.05 + i * 0.04,
                                                  duration: 0.2,
                                              }}
                                          >
                                              {tag}
                                          </motion.li>
                                      ))
                                    : null}
                            </ul>

                            <div className="sh-panel-stage-actions">
                                <Link
                                    to={active.cta?.to || active.path}
                                    className="sh-panel-cta"
                                    onClick={active.onNavigate}
                                >
                                    {active.cta?.label || 'Open'}
                                    <ArrowRight size={14} aria-hidden="true" />
                                </Link>
                                {active.secondary?.to && (
                                    active.secondary.external ? (
                                        <a
                                            href={active.secondary.to}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="sh-panel-site"
                                        >
                                            {active.secondary.label}
                                            <ArrowUpRight size={13} aria-hidden="true" />
                                        </a>
                                    ) : (
                                        <Link
                                            to={active.secondary.to}
                                            className="sh-panel-site"
                                            onClick={active.onNavigate}
                                        >
                                            {active.secondary.label}
                                            <ArrowRight size={13} aria-hidden="true" />
                                        </Link>
                                    )
                                )}
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </aside>
            </div>

            {(foot || footSecondary) && (
                <div className="sh-panel-foot">
                    {foot && (
                        <Link to={foot.to} onClick={foot.onNavigate}>
                            {foot.label}
                            <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    )}
                    {footSecondary && (
                        <Link
                            to={footSecondary.to}
                            className="sh-panel-foot-cta"
                            onClick={footSecondary.onNavigate}
                        >
                            {footSecondary.label}
                            <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    )}
                </div>
            )}
        </div>
    );
};

export default MegaStagePanel;
