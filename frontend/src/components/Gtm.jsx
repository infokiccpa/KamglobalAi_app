import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { hasMarketingConsent } from '../lib/metaPixel';
import { loadGtm, pushGtmPageView } from '../lib/gtm';

/** Loads GTM after marketing consent and pushes SPA page views to dataLayer. Admin excluded. */
const Gtm = () => {
    const { pathname, search } = useLocation();
    const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
    const lastTracked = useRef('');

    useEffect(() => {
        if (isAdmin || !hasMarketingConsent()) return;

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

    return null;
};

export default Gtm;
