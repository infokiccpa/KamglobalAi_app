import { useState } from 'react';
import { adminRequest } from './session';
import { readSheet } from './useSend';
import { ErrorNote } from './AdminUi';

// Bring rows in from a spreadsheet: choose a file, see how many rows were read, then import.
// The server saves the good rows and says why it left out the others.
const ImportBox = ({ title, hint, columns, sample, path, extra, disabled, onDone }) => {
    const [rows, setRows] = useState(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [inputKey, setInputKey] = useState(0);

    const choose = async (file) => {
        setError('');
        setResult(null);
        setRows(null);
        if (!file) return;
        try {
            const read = await readSheet(file);
            if (read.length) setRows(read);
            else setError('The first sheet has no rows under the column names.');
        } catch {
            setError('This file could not be read. Use .xlsx or .csv.');
        }
    };

    const send = async () => {
        setError('');
        setBusy(true);
        try {
            const res = await adminRequest(path, { body: { ...extra, rows } });
            setResult(res.data);
            setRows(null);
            setInputKey((k) => k + 1);
            onDone?.();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const template = () => {
        const line = (values) => values.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
        const url = URL.createObjectURL(new Blob([`${line(columns)}\r\n${line(sample)}\r\n`], { type: 'text/csv' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.toLowerCase().replace(/\W+/g, '-')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <details className="adm-card adm-import">
            <summary>{title}</summary>
            <p className="adm-muted">{hint} Columns: {columns.join(', ')}. Write dates as 2025-04-01, in cells formatted as text.</p>
            <div className="adm-import-row">
                <button type="button" className="adm-btn" onClick={template}>Download a sample file</button>
                <input key={inputKey} type="file" accept=".xlsx,.xls,.csv" aria-label={`${title}: file`} onChange={(e) => choose(e.target.files[0])} />
                {rows && <button type="button" className="adm-btn adm-btn--primary" disabled={busy || disabled} onClick={send}>Import {rows.length} row{rows.length === 1 ? '' : 's'}</button>}
            </div>
            <ErrorNote>{error}</ErrorNote>
            {result && (
                <div role="status">
                    <p className="adm-success">{result.added} added{result.skipped.length ? `, ${result.skipped.length} left out` : ''}.</p>
                    {result.skipped.length > 0 && <ul className="adm-import-skipped">{result.skipped.map((s) => <li key={s}>{s}</li>)}</ul>}
                </div>
            )}
        </details>
    );
};

export default ImportBox;
