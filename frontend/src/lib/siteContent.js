import { useSyncExternalStore } from 'react';
import { request } from './api';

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
