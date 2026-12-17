import { useAdminData } from '../useAdminData';
import { can, useSession } from '../session';

export const FIN = '/api/admin/fin';

export const useFinMeta = () => useAdminData(`${FIN}/meta`).data?.data;

// Money on finance screens and documents always shows the currency's own decimals.
export const amt = (value, currency) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(value) || 0);

export const KIND_LABELS = { quote: 'Quotation', invoice: 'Invoice', credit_note: 'Credit note' };

export const TAX_LABELS = {
    none: 'No tax',
    simple: 'Tax',
    intra: 'GST within the state (CGST + SGST)',
    inter: 'GST across states (IGST)',
    export: 'Export without tax (LUT)',
};

// What a person has typed or an old record holds stays choosable even when the branch list no longer has it.
export const withValue = (list, value) => (value && !list.includes(value) ? [value, ...list] : list);

export const METHODS = ['Bank transfer', 'UPI', 'Cheque', 'Cash', 'Card', 'Other'];

export const EXPENSE_CATEGORIES = ['Travel', 'Food', 'Accommodation', 'Office supplies', 'Phone and internet', 'Software', 'Client meeting', 'Other'];

// The lists a branch set in Finance settings, or the built-in choices when it set none. Branches are merged.
export const useFinLists = () => {
    // Only people with Finance access can read the company settings; everyone else keeps the built-in lists.
    const allowed = can(useSession()?.user, 'fin');
    const companies = useAdminData(allowed ? `${FIN}/meta` : null).data?.data?.companies || [];
    const names = (key, fallback) => {
        const all = [...new Set(companies.flatMap((c) => (c[key] || []).map((x) => x.name)))];
        return all.length ? all : fallback;
    };
    const sections = new Map();
    companies.forEach((c) => (c.tdsSections || []).forEach((s) => sections.set(s.code, s)));
    return { categories: names('expenseCategories', EXPENSE_CATEGORIES), methods: names('paymentMethods', METHODS), tdsSections: [...sections.values()] };
};
