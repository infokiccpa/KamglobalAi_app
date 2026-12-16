import { useAdminData } from '../useAdminData';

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

export const METHODS = ['Bank transfer', 'UPI', 'Cheque', 'Cash', 'Card', 'Other'];

export const EXPENSE_CATEGORIES = ['Travel', 'Food', 'Accommodation', 'Office supplies', 'Phone and internet', 'Software', 'Client meeting', 'Other'];
