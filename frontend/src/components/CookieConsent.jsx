import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    OPEN_COOKIE_SETTINGS_EVENT,
    acceptAllConsent,
    hasStoredConsent,
    necessaryOnlyConsent,
    readConsent,
    saveCustomConsent,
} from '../lib/consent';
import { loadGtm } from '../lib/gtm';
import { loadMetaPixel } from '../lib/metaPixel';
import './CookieConsent.css';

const applyTags = (state) => {
    if (state?.analytics) loadGtm();
    if (state?.marketing) loadMetaPixel();
};

const CookieConsent = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [manageOpen, setManageOpen] = useState(false);
    const [analytics, setAnalytics] = useState(false);
    const [marketing, setMarketing] = useState(false);

    useEffect(() => {
        const existing = readConsent();
        if (existing?.choice) {
            applyTags(existing);
            return undefined;
        }
        const timer = window.setTimeout(() => setIsVisible(true), 800);
        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        const open = () => {
            const current = readConsent();
            setAnalytics(Boolean(current?.analytics));
            setMarketing(Boolean(current?.marketing));
            setManageOpen(true);
            setIsVisible(true);
        };
        window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, open);
        return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, open);
    }, []);

    const close = (state) => {
        applyTags(state);
        setIsVisible(false);
        setManageOpen(false);
    };

    const onAcceptAll = () => close(acceptAllConsent());
    const onNecessaryOnly = () => close(necessaryOnlyConsent());
    const onSavePreferences = () => close(saveCustomConsent({ analytics, marketing }));

    if (!isVisible) return null;

    return (
        <div className="cookie-consent-container">
            <div
                className={`cookie-consent-card${manageOpen ? ' is-manage' : ''}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="cookie-title"
                aria-describedby="cookie-text"
            >
                <div className="cookie-content">
                    <div className="cookie-text">
                        <p id="cookie-title" className="cookie-title">
                            {manageOpen ? 'Cookie settings' : 'Cookies & measurement'}
                        </p>
                        <p id="cookie-text">
                            We use necessary storage so the site can run and remember this choice. Optional analytics
                            (Google Tag Manager / Google Analytics) and marketing measurement (Meta Pixel) load only if
                            you allow them. This choice does not subscribe you to email updates. You can{' '}
                            <Link to="/subscribe">subscribe</Link> separately and stop anytime.{' '}
                            <Link to="/privacy#cookies">Privacy &amp; cookies</Link>
                        </p>
                    </div>
                </div>

                {manageOpen && (
                    <div className="cookie-prefs" role="group" aria-label="Optional cookie categories">
                        <label className="cookie-pref is-locked">
                            <span>
                                <strong>Necessary</strong>
                                <small>Site operation, security, and remembering this choice.</small>
                            </span>
                            <input type="checkbox" checked disabled readOnly aria-label="Necessary always on" />
                        </label>
                        <label className="cookie-pref">
                            <span>
                                <strong>Analytics</strong>
                                <small>Google Tag Manager / Analytics — understand how the site is used.</small>
                            </span>
                            <input
                                type="checkbox"
                                checked={analytics}
                                onChange={(e) => setAnalytics(e.target.checked)}
                            />
                        </label>
                        <label className="cookie-pref">
                            <span>
                                <strong>Marketing</strong>
                                <small>Meta Pixel — measure visits and campaign performance.</small>
                            </span>
                            <input
                                type="checkbox"
                                checked={marketing}
                                onChange={(e) => setMarketing(e.target.checked)}
                            />
                        </label>
                        {hasStoredConsent() && (
                            <p className="cookie-prefs-note">
                                Turning categories off stops new loading. Already-loaded tags may remain until you
                                refresh the page.
                            </p>
                        )}
                    </div>
                )}

                <div className="cookie-actions">
                    {manageOpen ? (
                        <>
                            <button type="button" className="cookie-btn decline" onClick={onNecessaryOnly}>
                                Necessary only
                            </button>
                            <button type="button" className="cookie-btn secondary" onClick={onSavePreferences}>
                                Save choices
                            </button>
                            <button type="button" className="cookie-btn accept" onClick={onAcceptAll}>
                                Accept all
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" className="cookie-btn decline" onClick={onNecessaryOnly}>
                                Necessary only
                            </button>
                            <button
                                type="button"
                                className="cookie-btn secondary"
                                onClick={() => {
                                    const current = readConsent();
                                    setAnalytics(Boolean(current?.analytics));
                                    setMarketing(Boolean(current?.marketing));
                                    setManageOpen(true);
                                }}
                            >
                                Manage
                            </button>
                            <button type="button" className="cookie-btn accept" onClick={onAcceptAll}>
                                Accept all
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CookieConsent;
