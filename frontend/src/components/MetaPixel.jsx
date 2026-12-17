import { isAdminPath } from '../lib/adminPaths';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { CONSENT_CHANGED_EVENT } from '../lib/consent';
import { hasMarketingConsent, loadMetaPixel, trackMetaPageView } from '../lib/metaPixel';

/**
 * Loads Meta Pixel after marketing consent and sends PageView on SPA navigations.
 * Admin routes are excluded.
 */
const MetaPixel = () => {
    const { pathname, search } = useLocation();
    const isAdmin = isAdminPath(pathname);
    const lastTracked = useRef('');

    useEffect(() => {
        if (isAdmin || !hasMarketingConsent()) return;

        const key = `${pathname}${search}`;
        if (!window.fbq) {
            loadMetaPixel();
            lastTracked.current = key;
            return;
        }
        if (lastTracked.current === key) return;
        lastTracked.current = key;
        trackMetaPageView();
    }, [isAdmin, pathname, search]);

    useEffect(() => {
        const onChange = () => {
            if (isAdmin || !hasMarketingConsent()) return;
            loadMetaPixel();
        };
        window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
        return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
    }, [isAdmin]);

    return null;
};

export default MetaPixel;
