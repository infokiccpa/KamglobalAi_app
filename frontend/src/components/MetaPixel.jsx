import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { hasMarketingConsent, loadMetaPixel, trackMetaPageView } from '../lib/metaPixel';

/**
 * Loads Meta Pixel after marketing consent and sends PageView on SPA navigations.
 * Admin routes are excluded.
 */
const MetaPixel = () => {
    const { pathname, search } = useLocation();
    const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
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

    return null;
};

export default MetaPixel;
