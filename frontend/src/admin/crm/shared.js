import { useAdminData } from '../useAdminData';

export const CRM = '/api/admin/crm';

export const useCrmMeta = () => useAdminData(`${CRM}/meta`).data?.data;

export const money = (value, currency = 'USD') => {
    const amount = Number(value) || 0;
    const whole = Number.isInteger(amount) ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {};
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, ...whole }).format(amount);
};

// One total per currency; currencies are never added together.
export const moneyMap = (map) => {
    const entries = Object.entries(map || {});
    return entries.length ? entries.map(([currency, value]) => money(value, currency)).join(' · ') : '–';
};

export const label = (value) => {
    const text = String(value || '').replace(/_/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
};

export const dateInput = (value) => {
    if (!value) return '';
    const d = new Date(value);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// A date picked in the browser means "by the end of that working day".
export const followupValue = (date) => (date ? new Date(`${date}T18:00:00`).toISOString() : '');

export const isOverdue = (lead) =>
    Boolean(lead.nextFollowupAt && !['Won', 'Lost'].includes(lead.stage) && new Date(lead.nextFollowupAt) < new Date());

// Only web addresses become links, so a stored "javascript:" value can never run.
export const webLink = (value) => {
    const text = String(value || '').trim();
    if (/^https?:\/\//i.test(text)) return text;
    return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? `https://${text}` : null;
};
