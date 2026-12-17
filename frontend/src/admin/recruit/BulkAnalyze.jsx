import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { adminRequest } from '../session';
import { ErrorNote } from '../AdminUi';

// Reads every résumé of one job that has no current score, then the list can be sorted by score.
const BulkAnalyze = ({ jobId, onDone }) => {
    const [info, setInfo] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = async () => {
        try {
            const { data } = await adminRequest(`/api/admin/jobs/${jobId}/analyze`);
            setInfo(data);
            return data;
        } catch (err) {
            setError(err.message);
            return null;
        }
    };

    useEffect(() => {
        setInfo(null);
        setError('');
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [jobId]);

    const running = info?.run?.running;
    useEffect(() => {
        if (!running) return undefined;
        const t = setInterval(async () => {
            const next = await load();
            if (next && !next.run?.running) onDone();
        }, 2000);
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [running]);

    if (!info) return error ? <ErrorNote>{error}</ErrorNote> : null;
    if (!info.ai.ready) return <p className="adm-sub">{info.ai.message}</p>;

    const start = async () => {
        const n = Math.min(info.pending, info.max);
        if (!window.confirm(`Read ${n} résumé${n === 1 ? '' : 's'} with AI? Each one is a paid call, and the text leaves the server without names, emails or phone numbers.`)) return;
        setBusy(true);
        setError('');
        try {
            await adminRequest(`/api/admin/jobs/${jobId}/analyze`, { body: {} });
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const run = info.run;
    return (
        <div className="adm-card">
            <div className="adm-filters">
                <Sparkles size={16} aria-hidden="true" />
                <strong>AI résumé analysis</strong>
                <span className="adm-muted">{info.scored} of {info.withResume} scored{info.pending ? `, ${info.pending} waiting` : ''}</span>
                {running ? (
                    <span role="status">Reading {run.done} of {run.total}{run.failed ? `, ${run.failed} not readable` : ''}…</span>
                ) : (
                    <button type="button" className="adm-btn" disabled={busy || info.pending === 0} onClick={start}>
                        {info.pending ? `Analyze ${Math.min(info.pending, info.max)} résumé${info.pending === 1 ? '' : 's'}` : 'All résumés have a current score'}
                    </button>
                )}
            </div>
            {running && <progress max={run.total} value={run.done} aria-label="Analysis progress" style={{ width: '100%' }} />}
            {!running && run?.finishedAt && <p className="adm-sub">Last run read {run.done} résumés{run.failed ? `, ${run.failed} could not be read` : ''}.</p>}
            {info.pending > info.max && <p className="adm-sub">One run reads up to {info.max}. Run it again for the rest.</p>}
            <ErrorNote>{error}</ErrorNote>
        </div>
    );
};

export default BulkAnalyze;
