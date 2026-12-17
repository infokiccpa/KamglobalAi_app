import { isAdminPath } from '../lib/adminPaths';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { CONSENT_CHANGED_EVENT, hasAnalyticsConsent } from '../lib/consent';
import { loadGtm, pushGtmPageView } from '../lib/gtm';

/** Loads GTM after analytics consent and pushes SPA page views to dataLayer. Admin excluded. */
const Gtm = () => {
    const { pathname, search } = useLocation();
    const isAdmin = isAdminPath(pathname);
    const lastTracked = useRef('');

    useEffect(() => {
        if (isAdmin || !hasAnalyticsConsent()) return;

        const key = `${pathname}${search}`;
        if (!window.__kamGtmLoaded) {
            loadGtm();
            lastTracked.current = key;
            return;
        }
        if (lastTracked.current === key) return;
        lastTracked.current = key;
        pushGtmPageView(key);
    }, [isAdmin, pathname, search]);

    useEffect(() => {
        const onChange = () => {
            if (isAdmin || !hasAnalyticsConsent()) return;
            loadGtm();
        };
        window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
        return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
    }, [isAdmin]);

    return null;
};

export default Gtm;
