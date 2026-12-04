export const META_PIXEL_ID = '1655095696360387';
export const COOKIE_CONSENT_KEY = 'kamglobal_cookie_consent';

export const hasMarketingConsent = () => {
    if (typeof window === 'undefined') return false;
    try {
        return localStorage.getItem(COOKIE_CONSENT_KEY) === 'accepted';
    } catch {
        return false;
    }
};

export const loadMetaPixel = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!hasMarketingConsent()) return;

    if (window.fbq) {
        window.fbq('track', 'PageView');
        return;
    }

    const f = window;
    const b = document;
    const n = function () {
        if (n.callMethod) n.callMethod.apply(n, arguments);
        else n.queue.push(arguments);
    };
    f.fbq = n;
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];

    const t = b.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const s = b.getElementsByTagName('script')[0];
    s.parentNode.insertBefore(t, s);

    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
};

export const trackMetaPageView = () => {
    if (typeof window === 'undefined' || !hasMarketingConsent() || !window.fbq) return;
    window.fbq('track', 'PageView');
};
