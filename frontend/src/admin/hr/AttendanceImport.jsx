import { useState } from 'react';
import { adminRequest } from '../session';
import { ErrorNote } from '../AdminUi';
import { readSheet } from '../useSend';
import { HR } from './shared';

// For the export of a biometric machine: columns code, date (YYYY-MM-DD), in, out (HH:MM).
const AttendanceImport = () => {
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const load = async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        setError('');
        setMessage('');
        try {
            const res = await adminRequest(`${HR}/attendance/import`, { body: { rows: await readSheet(file) } });
            const { done, skipped, lines } = res.data;
            setMessage(`Imported ${done} row(s).${skipped ? ` ${skipped} skipped (rows ${lines.join(', ')}).` : ''} Reload to see them.`);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="adm-card">
            <h2>Import from an attendance machine</h2>
            <p className="adm-muted">A CSV or Excel file with the columns code, date (YYYY-MM-DD), in and out (HH:MM).</p>
            <input type="file" accept=".csv,.xlsx,.xls" aria-label="Attendance file" onChange={load} />
            {message && <p className="adm-success" role="status">{message}</p>}
            <ErrorNote>{error}</ErrorNote>
        </section>
    );
};

export default AttendanceImport;
