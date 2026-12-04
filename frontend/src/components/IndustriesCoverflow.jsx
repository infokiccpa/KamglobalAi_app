import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './IndustriesCoverflow.css';

const AUTO_MS = 4200;

const wrapOffset = (index, active, total) => {
    let offset = index - active;
    const half = Math.floor(total / 2);
    if (offset > half) offset -= total;
    if (offset < -half) offset += total;
    return offset;
};

/** Center-focus coverflow carousel for homepage industries. */
const IndustriesCoverflow = ({ items }) => {
    const total = items.length;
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
            className="icf"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
            }}
        >
            <div className="icf-stage" aria-roledescription="carousel" aria-label="Industries">
                {items.map((item, index) => {
                    const offset = wrapOffset(index, active, total);
                    const isCenter = offset === 0;
                    const Icon = item.icon;
                    const abs = Math.abs(offset);
                    const hidden = abs > 2;

                    const slide = Math.abs(offset);
                    const style = hidden
                        ? undefined
                        : {
                            transform: `translateX(${offset * 62}%) scale(${1 - slide * 0.14}) translateZ(${-slide * 80}px)`,
                            opacity: isCenter ? 1 : Math.max(0.45, 1 - slide * 0.22),
                            zIndex: 10 - slide,
                        };

                    return (
                        <article
                            key={item.title}
                            className={`icf-card${isCenter ? ' is-center' : ''}${hidden ? ' is-hidden' : ''}`}
                            data-offset={offset}
                            style={style}
                            aria-hidden={!isCenter}
                            aria-label={item.title}
                            onClick={isCenter || hidden ? undefined : () => goTo(index)}
                        >
                            <img
                                src={item.image}
                                alt=""
                                width={1280}
                                height={720}
                                loading={abs <= 1 ? 'eager' : 'lazy'}
                                decoding="async"
                                draggable={false}
                            />
                            <div className="icf-shade" aria-hidden="true" />
                            <div className="icf-body">
                                <span className="icf-icon" aria-hidden="true">
                                    <Icon size={20} strokeWidth={1.9} />
                                </span>
                                <h3>{item.title}</h3>
                                <p>{item.desc}</p>
                                {isCenter ? (
                                    <Link to={item.to} className="icf-cta">
                                        Explore solutions <ChevronRight size={15} aria-hidden="true" />
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        className="icf-cta icf-cta--ghost"
                                        onClick={() => goTo(index)}
                                        tabIndex={-1}
                                    >
                                        Explore solutions <ChevronRight size={15} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        </article>
                    );
                })}
            </div>

            <div className="icf-controls">
                <button type="button" className="icf-arrow" onClick={prev} aria-label="Previous industry">
                    <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <button type="button" className="icf-arrow" onClick={next} aria-label="Next industry">
                    <ChevronRight size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>
            </div>

            <p className="sr-only" aria-live="polite">
                Showing {items[active]?.title}
            </p>
        </div>
    );
};

export default IndustriesCoverflow;
