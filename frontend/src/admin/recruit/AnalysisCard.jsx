import { useState } from 'react';
import { Sparkles, Loader } from 'lucide-react';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { Badge, ErrorNote } from '../AdminUi';
import { formatDate } from '../format';

const VERDICTS = { strong: ['hired', 'Strong match'], possible: ['pending', 'Possible match'], weak: ['closed', 'Weak match'] };

export const ScoreBadge = ({ analysis }) => {
    if (analysis?.status !== 'ok') return <span className="adm-muted">{analysis?.status === 'failed' ? 'Not read' : '—'}</span>;
    const [tone, label] = VERDICTS[analysis.verdict] || VERDICTS.possible;
    return <span title={`${label}${analysis.stale ? ' (job changed since)' : ''}`}><Badge value={tone} label={`${analysis.score} · ${label}`} />{analysis.stale && <span className="adm-sub">Out of date</span>}</span>;
};

// Advice from the AI on this résumé against the job. It never moves the candidate.
const AnalysisCard = ({ application: a, editable, onDone }) => {
    const ai = useAdminData('/api/admin/applications/ai-status').data?.data;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const r = a.analysis;
    const ok = r?.status === 'ok';

    const run = async (force) => {
        setBusy(true);
        setError('');
        try {
            await adminRequest(`/api/admin/applications/${a._id}/analyze`, { body: { force } });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
            onDone();
        }
    };

    if (!ai) return null;
    if (!ai.ready && !r) return null;

    return (
        <section className="adm-card">
            <h2>AI résumé analysis</h2>
            <p className="adm-muted">Advice only. It does not move or reject anyone; the decision is yours.</p>
            {ok && (
                <>
                    <p><ScoreBadge analysis={r} /></p>
                    {r.summary && <p>{r.summary}</p>}
                    {r.experienceYears != null && <p className="adm-muted">Experience stated: about {r.experienceYears} years</p>}
                    {r.matched?.length > 0 && <><h3>Matches the job</h3><ul>{r.matched.map((m) => <li key={m}>✓ {m}</li>)}</ul></>}
                    {r.missing?.length > 0 && <><h3>Not shown in the résumé</h3><ul>{r.missing.map((m) => <li key={m}>✗ {m}</li>)}</ul></>}
                    {r.questions?.length > 0 && <><h3>Questions to ask</h3><ol>{r.questions.map((q) => <li key={q}>{q}</li>)}</ol></>}
                    <p className="adm-sub">Read {formatDate(r.at)}{r.byName ? ` by ${r.byName}` : ''}{r.model ? ` · ${r.model}` : ''}</p>
                    {r.stale && <p className="adm-sub">The job&apos;s wording changed after this was read. Analyze again for a current score.</p>}
                </>
            )}
            {r?.status === 'failed' && <p role="alert">Could not read this résumé: {r.error}</p>}
            {!r && <p className="adm-muted">Not analyzed yet.</p>}
            <ErrorNote>{error}</ErrorNote>
            {editable && ai.ready && (
                <div className="adm-form-actions">
                    <button type="button" className="adm-btn" disabled={busy} onClick={() => run(Boolean(r))}>
                        {busy ? <Loader size={16} aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />} {busy ? 'Reading…' : r ? 'Analyze again' : 'Analyze CV'}
                    </button>
                </div>
            )}
            {editable && !ai.ready && <p className="adm-sub">{ai.message}</p>}
        </section>
    );
};

export default AnalysisCard;
