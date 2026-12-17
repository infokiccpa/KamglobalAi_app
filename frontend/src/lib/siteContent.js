import { useEffect, useSyncExternalStore } from 'react';
import { request, apiUrl } from './api';

// What staff keep up to date in the admin panel (Website > Site content). Read once per visit and shared by
// every page. Anything not filled in is left out, so each page keeps its built-in wording.
let cache = null;
let pending = null;
const listeners = new Set();
const EMPTY = {};

const load = () => {
    if (!pending) {
        pending = request('/api/site')
            .then((res) => {
                cache = res.data || EMPTY;
                listeners.forEach((fn) => fn());
            })
            .catch(() => { pending = null; });
    }
};

const subscribe = (fn) => {
    listeners.add(fn);
    if (!cache) load();
    return () => listeners.delete(fn);
};

// The server and the first browser render both show the built-in wording, so the page hydrates cleanly.
export const useSite = () => useSyncExternalStore(subscribe, () => cache, () => null) || EMPTY;

// Only the parts that hold something, so a blank box in the admin never wipes the built-in text.
export const filled = (object = {}) => Object.fromEntries(Object.entries(object).filter(([, value]) => value));

// The logo staff uploaded, or the built-in one until they do. Used by the website and the admin panel.
export const useLogo = () => {
    const { logoVersion } = useSite();
    return logoVersion ? apiUrl(`/api/site/logo?v=${logoVersion}`) : '/logo.png?v=7';
};

// The browser-tab icon staff uploaded replaces the built-in links once the site text has loaded.
export const useFavicon = () => {
    const { faviconVersion } = useSite();
    useEffect(() => {
        if (!faviconVersion) return;
        const href = apiUrl(`/api/site/favicon?v=${faviconVersion}`);
        document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
            link.setAttribute('href', href);
            link.removeAttribute('type');
            link.removeAttribute('sizes');
        });
    }, [faviconVersion]);
};
