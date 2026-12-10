/** Browser consent for necessary storage vs analytics / marketing tags. */

export const COOKIE_CONSENT_KEY = 'kamglobal_cookie_consent';
export const COOKIE_CONSENT_META_KEY = 'kamglobal_cookie_consent_meta';
export const CONSENT_VERSION = 1;
export const OPEN_COOKIE_SETTINGS_EVENT = 'kam-open-cookie-settings';
export const CONSENT_CHANGED_EVENT = 'kam-consent-changed';

const VALID_CHOICES = new Set(['necessary', 'accepted', 'custom']);

const defaultState = () => ({
    version: CONSENT_VERSION,
    choice: null,
    analytics: false,
    marketing: false,
    updatedAt: null,
});

const safeGet = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};

const safeSet = (key, value) => {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
};

/** Migrate legacy string values: necessary | accepted */
const fromLegacy = (raw) => {
    if (raw === 'accepted') {
        return {
            version: CONSENT_VERSION,
            choice: 'accepted',
            analytics: true,
            marketing: true,
            updatedAt: null,
        };
    }
    if (raw === 'necessary') {
        return {
            version: CONSENT_VERSION,
            choice: 'necessary',
            analytics: false,
            marketing: false,
            updatedAt: null,
        };
    }
    return null;
};

export const readConsent = () => {
    const legacy = fromLegacy(safeGet(COOKIE_CONSENT_KEY));
    const metaRaw = safeGet(COOKIE_CONSENT_META_KEY);
    if (metaRaw) {
        try {
            const parsed = JSON.parse(metaRaw);
            if (parsed && VALID_CHOICES.has(parsed.choice)) {
                return {
                    version: Number(parsed.version) || CONSENT_VERSION,
                    choice: parsed.choice,
                    analytics: Boolean(parsed.analytics),
                    marketing: Boolean(parsed.marketing),
                    updatedAt: parsed.updatedAt || null,
                };
            }
        } catch {
            /* fall through */
        }
    }
    return legacy;
};

export const hasStoredConsent = () => Boolean(readConsent()?.choice);

export const hasAnalyticsConsent = () => Boolean(readConsent()?.analytics);

export const hasMarketingConsent = () => Boolean(readConsent()?.marketing);

export const saveConsent = ({ choice, analytics, marketing }) => {
    const next = {
        version: CONSENT_VERSION,
        choice,
        analytics: Boolean(analytics),
        marketing: Boolean(marketing),
        updatedAt: new Date().toISOString(),
    };

    // Legacy key: any optional category on → accepted (KaiChat waits on this key).
    // GTM / Meta still gate on analytics / marketing flags below.
    safeSet(COOKIE_CONSENT_KEY, next.analytics || next.marketing ? 'accepted' : 'necessary');
    safeSet(COOKIE_CONSENT_META_KEY, JSON.stringify(next));

    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: next }));
    }
    return next;
};

export const acceptAllConsent = () =>
    saveConsent({ choice: 'accepted', analytics: true, marketing: true });

export const necessaryOnlyConsent = () =>
    saveConsent({ choice: 'necessary', analytics: false, marketing: false });

export const saveCustomConsent = ({ analytics, marketing }) => {
    const a = Boolean(analytics);
    const m = Boolean(marketing);
    if (!a && !m) return necessaryOnlyConsent();
    if (a && m) return acceptAllConsent();
    return saveConsent({ choice: 'custom', analytics: a, marketing: m });
};

export const openCookieSettings = () => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
};

export const emptyConsent = defaultState;
