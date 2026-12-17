import { isAdminPath } from '../lib/adminPaths';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { hasMarketingConsent } from '../lib/metaPixel';
import { loadGa4, trackGa4PageView } from '../lib/ga4';

/** Loads GA4 after marketing consent and tracks SPA page views. Admin excluded. */
const Ga4 = () => {
    const { pathname, search } = useLocation();
    const isAdmin = isAdminPath(pathname);
    const lastTracked = useRef('');

    useEffect(() => {
        if (isAdmin || !hasMarketingConsent()) return;

        const key = `${pathname}${search}`;
        if (!window.__kamGa4Loaded) {
            loadGa4();
            lastTracked.current = key;
            return;
        }
        if (lastTracked.current === key) return;
        lastTracked.current = key;
        trackGa4PageView(key);
    }, [isAdmin, pathname, search]);

    return null;
};

export default Ga4;
