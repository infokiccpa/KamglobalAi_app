import { useState } from 'react';
import { useSend } from '../useSend';
import { ErrorNote, Field } from '../AdminUi';

const TYPES = [['text', 'Short answer'], ['yesno', 'Yes or no'], ['list', 'Choose from a list']];
const toRow = (q) => ({ text: q.text, type: q.type, options: (q.options || []).join(', '), required: Boolean(q.required), expected: q.expected || '' });

// Screening questions on this job's apply form. Saved on their own, apart from the job details.
const Questions = ({ url, initial, send, error }) => {
    const [rows, setRows] = useState(() => initial.map(toRow));
    const [saved, setSaved] = useState(false);
    const change = (next) => { setSaved(false); setRows(next); };
    const set = (i, key, value) => change(rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)));
    const submit = async (e) => {
        e.preventDefault();
        const questions = rows.map((r) => ({ ...r, options: r.options.split(',') }));
        if (await send(url, { method: 'PUT', body: { questions } })) setSaved(true);
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Screening questions</h2>
            <p className="adm-muted">Asked on the apply form. An answer other than the expected one is marked for you; nobody is rejected automatically.</p>
            {rows.map((r, i) => (
                <div className="adm-grid" key={i}>
                    <Field label={`Question ${i + 1}`} full><input required maxLength={300} value={r.text} onChange={(e) => set(i, 'text', e.target.value)} /></Field>
                    <Field label="Answer type"><select value={r.type} onChange={(e) => set(i, 'type', e.target.value)}>{TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
                    <Field label="Expected answer" hint="Optional. The candidate never sees it."><input maxLength={100} value={r.expected} onChange={(e) => set(i, 'expected', e.target.value)} /></Field>
                    {r.type === 'list' && <Field label="Choices" hint="Separate with commas." full><input required value={r.options} onChange={(e) => set(i, 'options', e.target.value)} /></Field>}
                    <label className="crm-check"><input type="checkbox" checked={r.required} onChange={(e) => set(i, 'required', e.target.checked)} /> Must be answered</label>
                    <button type="button" className="adm-link" onClick={() => change(rows.filter((_r, n) => n !== i))}>Remove question {i + 1}</button>
                </div>
            ))}
            <ErrorNote>{error}</ErrorNote>
            {saved && <p className="adm-success" role="status">Questions saved.</p>}
            <div className="adm-form-actions">
                {rows.length < 10 && <button type="button" className="adm-btn" onClick={() => change([...rows, { text: '', type: 'text', options: '', required: false, expected: '' }])}>Add question</button>}
                <button type="submit" className="adm-btn adm-btn--primary">Save questions</button>
            </div>
        </form>
    );
};

const JobQuestions = ({ jobId }) => {
    const url = `/api/admin/jobs/${jobId}/questions`;
    const { res, error, send } = useSend(url);
    if (!res) return <ErrorNote>{error}</ErrorNote>;
    return <Questions url={url} initial={res.data} send={send} error={error} />;
};

export default JobQuestions;
