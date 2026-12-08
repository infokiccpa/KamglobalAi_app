import { hasMarketingConsent } from './metaPixel';

const GA4_MEASUREMENT_ID = 'G-PSBQN0L0PT';

export const loadGa4 = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!hasMarketingConsent()) return;

    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
        window.gtag = function gtag() {
            window.dataLayer.push(arguments);
        };
    }

    if (window.__kamGa4Loaded) {
        window.gtag('event', 'page_view', {
            page_path: `${window.location.pathname}${window.location.search}`,
            page_title: document.title,
        });
        return;
    }

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`;
    document.head.appendChild(script);

    window.gtag('js', new Date());
    window.gtag('config', GA4_MEASUREMENT_ID, {
        send_page_view: false,
        anonymize_ip: true,
    });
    window.__kamGa4Loaded = true;

    window.gtag('event', 'page_view', {
        page_path: `${window.location.pathname}${window.location.search}`,
        page_title: document.title,
    });
};

export const trackGa4PageView = (path) => {
    if (typeof window === 'undefined' || !hasMarketingConsent() || typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
        page_path: path || `${window.location.pathname}${window.location.search}`,
        page_title: document.title,
    });
};
