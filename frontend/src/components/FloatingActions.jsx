import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { WA_OFFICES, whatsappLink } from '../data/company';
import Flag from './Flag';
import KaiAvatar from './KaiAvatar';
import './AssistDock.css';

const WhatsAppIcon = ({ size = 22 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path
            fill="currentColor"
            d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"
        />
    </svg>
);

const FLAG_FOR = { india: 'IN', world: 'KW' };

const toggleKai = () => {
    window.dispatchEvent(new CustomEvent('kam-kai-toggle'));
};

const FloatingActions = () => {
    const [waOpen, setWaOpen] = useState(false);
    const [kaiOpen, setKaiOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        const onKaiState = (event) => setKaiOpen(Boolean(event.detail?.open));
        window.addEventListener('kam-kai-state', onKaiState);
        return () => window.removeEventListener('kam-kai-state', onKaiState);
    }, []);

    useEffect(() => {
        if (!waOpen) return undefined;
        const closeOnOutside = (event) => {
            if (!menuRef.current?.contains(event.target)) setWaOpen(false);
        };
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setWaOpen(false);
        };
        document.addEventListener('pointerdown', closeOnOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [waOpen]);

    return (
        <div className="assist-rail" aria-label="Quick assist">
            <div className="assist-slot">
                <button
                    type="button"
                    className={`assist-btn assist-btn--kai${kaiOpen ? ' is-open' : ''}`}
                    aria-expanded={kaiOpen}
                    aria-label={kaiOpen ? 'Close Ask KAM' : 'Ask KAM'}
                    onClick={() => {
                        setWaOpen(false);
                        toggleKai();
                    }}
                >
                    <span className="assist-tip">Ask KAM</span>
                    <span className="assist-kai-core assist-kai-core--avatar" aria-hidden="true">
                        <span className="assist-kai-string" />
                        <span className="assist-kai-glow" />
                        <KaiAvatar size={52} />
                    </span>
                </button>
            </div>

            <div className="assist-slot" ref={menuRef}>
                <AnimatePresence>
                    {waOpen && (
                        <motion.div
                            className="assist-wa-menu"
                            role="menu"
                            aria-label="Choose a WhatsApp number"
                            initial={{ opacity: 0, x: 10, scale: 0.96 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 8, scale: 0.96 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <div className="assist-wa-menu-head">
                                <span className="assist-wa-menu-mark" aria-hidden="true">
                                    <WhatsAppIcon size={16} />
                                </span>
                                <div>
                                    <strong>WhatsApp</strong>
                                    <small>India or World — pick your region</small>
                                </div>
                            </div>
                            {WA_OFFICES.map((office) => (
                                <a
                                    key={office.id}
                                    role="menuitem"
                                    href={whatsappLink(undefined, office.whatsapp)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setWaOpen(false)}
                                >
                                    <span className="assist-wa-flag" aria-hidden="true">
                                        <Flag code={FLAG_FOR[office.id]} />
                                    </span>
                                    <span className="assist-wa-office">
                                        <strong>{office.label}</strong>
                                        <small>{office.note}</small>
                                        <em>{office.phone}</em>
                                    </span>
                                </a>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>

                <button
                    type="button"
                    className={`assist-btn assist-btn--wa${waOpen ? ' is-open' : ''}`}
                    aria-expanded={waOpen}
                    aria-label={waOpen ? 'Close WhatsApp options' : 'Chat on WhatsApp'}
                    onClick={() => setWaOpen((open) => !open)}
                >
                    <span className="assist-tip">WhatsApp</span>
                    {!waOpen && <span className="assist-wa-ping" aria-hidden="true" />}
                    {waOpen ? <X size={20} strokeWidth={2.4} /> : <WhatsAppIcon />}
                </button>
            </div>
        </div>
    );
};

export default FloatingActions;
