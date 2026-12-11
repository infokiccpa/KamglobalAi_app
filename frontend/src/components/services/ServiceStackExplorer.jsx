import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { resolveAccentTitle } from '../page/PageKit';
import './ServiceStackExplorer.css';

const WINDOW = 2;
const CARD_GAP = 148;
/* Card slide — always 0.2s */
const MOVE = { duration: 0.2, ease: [0.22, 1, 0.36, 1] };

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const FlowCard = ({ item, index, activeIndex, onSelect }) => {
    const navigate = useNavigate();
    const rel = index - activeIndex;
    const depth = Math.abs(rel);
    const isCenter = rel === 0;
    const openTo = item.to || item.secondaryTo;

    const Icon = item.icon;
    const titleParts = resolveAccentTitle(item.title);

    const openService = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!openTo) return;
        navigate(openTo);
    };

    return (
        <motion.div
            id={`sv-flow-${item.key}`}
            role="option"
            tabIndex={0}
            aria-selected={isCenter}
            aria-label={item.title}
            className={`sv-flow-card${isCenter ? ' is-pop' : ' is-side'}${rel < 0 ? ' is-left' : ''}${rel > 0 ? ' is-right' : ''}`}
            initial={false}
            animate={{
                x: rel * CARD_GAP,
                y: isCenter ? -10 : 14 + depth * 8,
                scale: isCenter ? 1.05 : Math.max(0.82, 0.97 - depth * 0.07),
                rotate: isCenter ? 0 : clamp(rel * 4.5, -11, 11),
                opacity: depth > 2 ? 0 : 1,
                filter: isCenter
                    ? 'blur(0px) brightness(1)'
                    : `blur(${Math.min(4.2, 1.2 + depth * 1.4)}px) brightness(${Math.max(0.55, 0.92 - depth * 0.14)})`,
                zIndex: isCenter ? 50 : Math.max(1, 24 - depth * 6),
            }}
            transition={MOVE}
            onClick={(event) => {
                event.stopPropagation();
                if (isCenter && openTo) {
                    navigate(openTo);
                    return;
                }
                onSelect(index);
            }}
            onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                if (isCenter && openTo) navigate(openTo);
                else onSelect(index);
            }}
        >
            <span className="sv-flow-card-shade" aria-hidden="true" />
            <span className="sv-flow-card-glow" aria-hidden="true" />
            <div className="sv-flow-card-top">
                {Icon && (
                    <motion.span
                        className="sv-flow-card-icon"
                        aria-hidden="true"
                        animate={isCenter ? { scale: 1.08, rotate: -6 } : { scale: 1, rotate: 0 }}
                        transition={MOVE}
                    >
                        <Icon size={isCenter ? 20 : 18} strokeWidth={1.7} />
                    </motion.span>
                )}
                {item.tag && <span className="sv-flow-card-tag">{item.tag}</span>}
            </div>
            <h3>
                {titleParts.accent ? (
                    <>
                        {titleParts.text}{' '}
                        <span className="sv-flow-card-accent">{titleParts.accent}</span>
                    </>
                ) : item.title}
            </h3>
                    <AnimatePresence mode="wait">
                {isCenter && (
                    <motion.div
                        key={`${item.key}-body`}
                        className="sv-flow-card-body"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={MOVE}
                    >
                        {item.teaser ? (
                            <p>{item.teaser}</p>
                        ) : item.desc ? (
                            <p className="sv-flow-card-teaser">
                                {item.desc.length > 96 ? `${item.desc.slice(0, 93).trim()}…` : item.desc}
                            </p>
                        ) : null}
                        {openTo && (
                            <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={MOVE}
                            >
                                <Link to={openTo} className="sv-flow-card-cta" onClick={openService}>
                                    {item.cta || 'Open service'} <ArrowRight size={14} aria-hidden="true" />
                                </Link>
                            </motion.div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

const ServiceStackExplorer = ({ items = [], emptyLabel = 'No services match that search.' }) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const maxIndex = Math.max(0, items.length - 1);

    useEffect(() => {
        if (!items.length) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setActiveIndex(0);
            return;
        }
        if (activeIndex > maxIndex) setActiveIndex(0);
    }, [items, activeIndex, maxIndex]);

    const selected = items[activeIndex] || null;

    const visibleIndexes = (() => {
        if (!items.length) return [];
        const set = new Set();
        for (let rel = -WINDOW; rel <= WINDOW; rel += 1) {
            const index = activeIndex + rel;
            if (index >= 0 && index < items.length) set.add(index);
        }
        return [...set].sort((a, b) => a - b);
    })();

    const goTo = (index) => {
        setActiveIndex(clamp(index, 0, maxIndex));
    };

    const step = (dir) => {
        goTo(activeIndex + dir);
    };

    if (!items.length) {
        return <p className="sv-empty" role="status">{emptyLabel}</p>;
    }

    return (
        <div className="sv-flow">
            <div className="sv-flow-stage-wrap">
                <div
                    className="sv-flow-stage"
                    role="listbox"
                    aria-label="Service cards. Click left or right side to move one card."
                    aria-activedescendant={selected ? `sv-flow-${selected.key}` : undefined}
                >
                    <p className="sv-flow-hint">Click left or right side · one card at a time</p>

                    <div className="sv-flow-rail">
                        {visibleIndexes.map((index) => (
                            <FlowCard
                                key={items[index].key}
                                item={items[index]}
                                index={index}
                                activeIndex={activeIndex}
                                onSelect={goTo}
                            />
                        ))}

                        <button
                            type="button"
                            className="sv-flow-zone sv-flow-zone--left"
                            aria-label="Previous service"
                            disabled={activeIndex <= 0}
                            onClick={() => step(-1)}
                        />
                        <button
                            type="button"
                            className="sv-flow-zone sv-flow-zone--right"
                            aria-label="Next service"
                            disabled={activeIndex >= maxIndex}
                            onClick={() => step(1)}
                        />
                    </div>

                    <p className="sv-flow-count">
                        <strong>{activeIndex + 1}</strong>
                        <span>/ {items.length}</span>
                    </p>

                    <div className="sv-flow-progress" aria-hidden="true">
                        <span style={{ width: `${items.length <= 1 ? 100 : (activeIndex / maxIndex) * 100}%` }} />
                    </div>
                </div>
            </div>

            <aside className="sv-flow-detail" aria-live="polite">
                <AnimatePresence mode="wait">
                    {selected && (
                        <motion.div
                            key={selected.key}
                            className="sv-flow-detail-card"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={MOVE}
                        >
                            {(() => {
                                const DetailIcon = selected.icon;
                                const detailTitle = resolveAccentTitle(selected.title);
                                return (
                                    <>
                                        <div className="sv-flow-detail-hero">
                                            <div className="sv-flow-detail-hero-copy">
                                                {selected.tag && <span className="sv-flow-detail-tag">{selected.tag}</span>}
                                                <h3>
                                                    {detailTitle.accent ? (
                                                        <>
                                                            {detailTitle.text}{' '}
                                                            <span className="sv-flow-detail-accent">{detailTitle.accent}</span>
                                                        </>
                                                    ) : selected.title}
                                                </h3>
                                            </div>
                                            {DetailIcon && (
                                                <span className="sv-flow-detail-icon" aria-hidden="true">
                                                    <DetailIcon size={26} strokeWidth={1.7} />
                                                </span>
                                            )}
                                        </div>

                                        <div className="sv-flow-detail-scroll">
                                            {selected.desc && <p className="sv-flow-detail-lead">{selected.desc}</p>}

                                            {selected.capabilities?.length > 0 && (
                                                <div className="sv-flow-detail-block">
                                                    <div className="sv-flow-detail-block-head">
                                                        <h4>Coverage</h4>
                                                        <span>{selected.capabilities.length} items</span>
                                                    </div>
                                                    <ul>
                                                        {selected.capabilities.map((cap) => (
                                                            <li key={cap}>
                                                                <CheckCircle2 size={15} aria-hidden="true" />
                                                                <span>{cap}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {!selected.capabilities?.length && selected.points?.length > 0 && (
                                                <div className="sv-flow-detail-block">
                                                    <div className="sv-flow-detail-block-head">
                                                        <h4>Highlights</h4>
                                                    </div>
                                                    <ul>
                                                        {selected.points.map((point) => (
                                                            <li key={point}>
                                                                <CheckCircle2 size={15} aria-hidden="true" />
                                                                <span>{point}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {selected.note && <p className="sv-flow-detail-note">{selected.note}</p>}
                                        </div>

                                        <div className="sv-flow-detail-actions">
                                            {selected.to && (
                                                <Link to={selected.to} className="sv-flow-detail-primary">
                                                    {selected.cta || 'Open service page'} <ArrowRight size={15} aria-hidden="true" />
                                                </Link>
                                            )}
                                            {selected.secondaryTo && (
                                                <Link to={selected.secondaryTo} className="sv-flow-detail-secondary">
                                                    {selected.secondaryCta || 'Enquire'} <ArrowRight size={14} aria-hidden="true" />
                                                </Link>
                                            )}
                                        </div>
                                    </>
                                );
                            })()}
                        </motion.div>
                    )}
                </AnimatePresence>
            </aside>
        </div>
    );
};

export default ServiceStackExplorer;
