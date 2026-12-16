import { useState } from 'react';
import { useSend } from '../useSend';
import { downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { INTERVIEW_MODES, INTERVIEW_ROUNDS, INTERVIEW_SCORES, feedbackLine, formatDate } from '../format';

const URL_BASE = '/api/admin/core/interviews';

const Feedback = ({ item, send }) => {
    const [form, setForm] = useState(() => ({ skills: '', communication: '', culture: '', comments: '', ...item.own, recommend: item.own ? String(item.own.recommend) : '' }));
    const [saved, setSaved] = useState(false);
    const set = (key) => (e) => { setSaved(false); setForm((f) => ({ ...f, [key]: e.target.value })); };
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${URL_BASE}/${item.application}/${item._id}/feedback`, { body: { ...form, recommend: form.recommend === 'true' } })) setSaved(true);
    };
    return (
        <form className="adm-form" onSubmit={submit}>
            <div className="adm-grid">
                {INTERVIEW_SCORES.map(([key, title]) => (
                    <Field key={key} label={`${title} (1 to 5) *`}>
                        <select required value={form[key]} onChange={set(key)}><option value="">Choose…</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
                    </Field>
                ))}
                <Field label="Recommend? *"><select required value={form.recommend} onChange={set('recommend')}><option value="">Choose…</option><option value="true">Yes</option><option value="false">No</option></select></Field>
                <Field label="Comments" full><textarea rows={3} maxLength={2000} value={form.comments} onChange={set('comments')} /></Field>
            </div>
            {saved && <p className="adm-success" role="status">Feedback saved.</p>}
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">{item.own ? 'Update feedback' : 'Save feedback'}</button></div>
        </form>
    );
};

const MyInterviews = () => {
    const { res, error, send } = useSend(URL_BASE);
    const [fileError, setFileError] = useState('');
    const resume = (item) => downloadFile(`${URL_BASE}/${item.application}/resume`, `${item.name}-resume`).catch((err) => setFileError(err.message));

    return (
        <>
            <PageTitle title="My interviews" sub="Candidates you are on the panel for. Others’ feedback appears after you give yours." />
            <ErrorNote>{error || fileError}</ErrorNote>
            {!res ? <Spinner /> : !res.data.length ? <Empty title="No interviews for you" /> : res.data.map((item) => (
                <section className="adm-card" key={item._id}>
                    <h2>{item.name}</h2>
                    <p>
                        {INTERVIEW_ROUNDS.find((r) => r.value === item.round)?.label} · {formatDate(item.scheduledAt, true)} · {INTERVIEW_MODES.find((m) => m.value === item.mode)?.label}{' '}
                        {item.outcome === 'cancelled' && <Badge value="closed" label="Cancelled" />}
                    </p>
                    <p className="adm-muted">{[item.position, item.experience, item.qualification, item.currentCompany].filter(Boolean).join(' · ')}</p>
                    {item.notes && <p>{item.notes}</p>}
                    <p>
                        {item.meetingLink && <a href={item.meetingLink} target="_blank" rel="noopener noreferrer">Join the meeting</a>}{' '}
                        {item.hasResume && <button type="button" className="adm-link" onClick={() => resume(item)}>Résumé</button>}
                    </p>
                    {item.others.map((f) => <p key={f.byName} className="adm-muted">{feedbackLine(f)} {f.comments}</p>)}
                    {item.outcome !== 'cancelled' && <Feedback item={item} send={send} />}
                </section>
            ))}
        </>
    );
};

export default MyInterviews;
