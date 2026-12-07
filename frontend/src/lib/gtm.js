import { hasMarketingConsent } from './metaPixel';

const GTM_CONTAINER_ID = 'GTM-WPBDJQ8H';

/** Official GTM bootstrap — loads only after marketing consent. */
export const loadGtm = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!hasMarketingConsent()) return;
    if (window.__kamGtmLoaded) {
        pushGtmPageView();
        return;
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
        'gtm.start': new Date().getTime(),
        event: 'gtm.js',
    });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`;
    const first = document.getElementsByTagName('script')[0];
    first.parentNode.insertBefore(script, first);

    window.__kamGtmLoaded = true;
};

export const pushGtmPageView = (path) => {
    if (typeof window === 'undefined' || !hasMarketingConsent()) return;
    window.dataLayer = window.dataLayer || [];
    const pagePath = path || `${window.location.pathname}${window.location.search}`;
    window.dataLayer.push({
        event: 'virtualPageview',
        page_path: pagePath,
        page_title: document.title,
        page_location: `${window.location.origin}${pagePath}`,
    });
};
