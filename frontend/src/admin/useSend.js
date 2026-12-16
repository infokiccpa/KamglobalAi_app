import { useState } from 'react';
import { useAdminData } from './useAdminData';
import { adminRequest } from './session';

// A screen's data plus a way to change it: errors are kept for showing and the data is fetched again.
export const useSend = (path) => {
    const { data, error, stale, reload } = useAdminData(path);
    const [actionError, setActionError] = useState('');
    const send = async (url, options) => {
        setActionError('');
        try {
            const res = await adminRequest(url, { method: 'POST', ...options });
            reload();
            return res;
        } catch (err) {
            setActionError(err.message);
            return null;
        }
    };
    return { res: data || stale, error: actionError || error, send, reload };
};

// Rows of the first sheet of a CSV or Excel file, with lower-case column names.
export const readSheet = async (file) => {
    const XLSX = await import('xlsx');
    const book = XLSX.read(await file.arrayBuffer(), { raw: true });
    return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: '', raw: false })
        .map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), String(v).trim()])));
};
