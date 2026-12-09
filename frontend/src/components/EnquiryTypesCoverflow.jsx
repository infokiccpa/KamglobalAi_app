import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Send } from 'lucide-react';
import './EnquiryTypesCoverflow.css';

const AUTO_MS = 4800;

const wrapOffset = (index, active, total) => {
    let offset = index - active;
    const half = Math.floor(total / 2);
    if (offset > half) offset -= total;
    if (offset < -half) offset += total;
    return offset;
};

/** Compact coverflow for Contact enquiry-type cards. */
const EnquiryTypesCoverflow = ({ items, selectedType, onSelect, helpHref = '#form' }) => {
    const cards = [
        ...items,
        {
            key: 'help',
            title: 'Not sure which fits?',
            desc: 'Go straight to the form and describe what you need.',
            cta: true,
        },
    ];
    const total = cards.length;
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);
    const reduceMotion = useRef(
        typeof window !== 'undefined'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );

    const goTo = useCallback((index) => {
        setActive(((index % total) + total) % total);
    }, [total]);

    const next = useCallback(() => goTo(active + 1), [active, goTo]);
    const prev = useCallback(() => goTo(active - 1), [active, goTo]);

    useEffect(() => {
        if (paused || reduceMotion.current || total < 2) return undefined;
        const id = window.setInterval(() => {
            setActive((current) => (current + 1) % total);
        }, AUTO_MS);
        return () => window.clearInterval(id);
    }, [paused, total]);

    return (
        <div
            className="etf"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
            }}
        >
            <div className="etf-stage" aria-roledescription="carousel" aria-label="Enquiry types">
                {cards.map((item, index) => {
                    const offset = wrapOffset(index, active, total);
                    const isCenter = offset === 0;
                    const abs = Math.abs(offset);
                    const hidden = abs > 2;
                    const Icon = item.icon || Send;
                    const selected = !item.cta && !item.link && selectedType === item.type;
                    const slide = Math.abs(offset);

                    const style = hidden
                        ? undefined
                        : {
                            transform: `translateX(${offset * 58}%) scale(${1 - slide * 0.12}) translateZ(${-slide * 70}px)`,
                            opacity: isCenter ? 1 : Math.max(0.42, 1 - slide * 0.24),
                            zIndex: 10 - slide,
                        };

                    const body = (
                        <>
                            <span className="etf-num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                            <span className="etf-top">
                                <span className="etf-icon" aria-hidden="true">
                                    <Icon size={18} strokeWidth={1.9} />
                                </span>
                                {selected && (
                                    <span className="etf-selected">
                                        <Check size={11} strokeWidth={3} aria-hidden="true" /> Selected
                                    </span>
                                )}
                            </span>
                            <h3>{item.title}</h3>
                            <p>{item.desc}</p>
                            <span className="etf-link">
                                {item.cta ? 'Open the form' : item.link ? 'View careers' : 'Choose this enquiry'}
                                <ArrowRight size={14} aria-hidden="true" />
                            </span>
                        </>
                    );

                    const className = `etf-card${isCenter ? ' is-center' : ''}${hidden ? ' is-hidden' : ''}${selected ? ' is-selected' : ''}${item.cta ? ' etf-card--cta' : ''}`;

                    if (item.cta) {
                        return (
                            <a
                                key="help"
                                href={helpHref}
                                className={className}
                                data-offset={offset}
                                style={style}
                                aria-hidden={!isCenter}
                                onClick={isCenter || hidden ? undefined : (e) => { e.preventDefault(); goTo(index); }}
                            >
                                {body}
                            </a>
                        );
                    }

                    if (item.link) {
                        return (
                            <Link
                                key={item.title}
                                to={item.link}
                                className={className}
                                data-offset={offset}
                                style={style}
                                aria-hidden={!isCenter}
                                tabIndex={isCenter ? 0 : -1}
                                onClick={isCenter || hidden ? undefined : (e) => { e.preventDefault(); goTo(index); }}
                            >
                                {body}
                            </Link>
                        );
                    }

                    return (
                        <button
                            key={item.title}
                            type="button"
                            className={className}
                            data-offset={offset}
                            style={style}
                            aria-hidden={!isCenter}
                            aria-pressed={selected}
                            tabIndex={isCenter ? 0 : -1}
                            onClick={() => {
                                if (!isCenter) {
                                    goTo(index);
                                    return;
                                }
                                onSelect?.(item.type);
                            }}
                        >
                            {body}
                        </button>
                    );
                })}
            </div>

            <div className="etf-controls">
                <button type="button" className="etf-arrow" onClick={prev} aria-label="Previous enquiry type">
                    <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <div className="etf-dots" role="tablist" aria-label="Enquiry type slides">
                    {cards.map((item, index) => (
                        <button
                            key={item.key || item.title}
                            type="button"
                            className={`etf-dot${index === active ? ' is-active' : ''}`}
                            aria-label={`Show ${item.title}`}
                            aria-selected={index === active}
                            onClick={() => goTo(index)}
                        />
                    ))}
                </div>
                <button type="button" className="etf-arrow" onClick={next} aria-label="Next enquiry type">
                    <ChevronRight size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>
            </div>

            <p className="sr-only" aria-live="polite">
                Showing {cards[active]?.title}
            </p>
        </div>
    );
};

export default EnquiryTypesCoverflow;
