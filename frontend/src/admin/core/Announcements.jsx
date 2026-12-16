import { useState } from 'react';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { showDay } from '../hr/shared';
import { formatDate } from '../format';

const URL_BASE = '/api/admin/core/announcements';
const BLANK = { title: '', body: '', branch: '', until: '' };

const Announcements = () => {
    const { res, error, send } = useSend(URL_BASE);
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const submit = async (e) => {
        e.preventDefault();
        if (await send(URL_BASE, { body: form })) setForm(BLANK);
    };

    return (
        <>
            <PageTitle title="Announcements" sub="Company notices for everyone, or for one branch." />
            <ErrorNote>{error}</ErrorNote>
            {res?.canPost && (
                <form className="adm-card adm-form" onSubmit={submit}>
                    <h2>New announcement</h2>
                    <div className="adm-grid">
                        <Field label="Title *" full><input required maxLength={150} value={form.title} onChange={set('title')} /></Field>
                        <Field label="Message *" full><textarea required rows={3} maxLength={2000} value={form.body} onChange={set('body')} /></Field>
                        <Field label="For">
                            <select value={form.branch} onChange={set('branch')}>
                                <option value="">Everyone</option>
                                {res.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                            </select>
                        </Field>
                        <Field label="Show until" hint="Leave empty to keep showing."><input type="date" value={form.until} onChange={set('until')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Post</button></div>
                </form>
            )}
            {!res ? <Spinner /> : !res.data.length ? <Empty title="No announcements" /> : res.data.map((a) => (
                <article className="adm-card adm-notice" key={a._id}>
                    <h2>{a.title}</h2>
                    <p>{a.body}</p>
                    <small>
                        {a.byName} · {formatDate(a.createdAt)} · {a.branch?.name || 'Everyone'}{a.until ? ` · until ${showDay(a.until)}` : ''}
                    </small>
                    {res.canPost && <button type="button" className="adm-link adm-danger" onClick={() => window.confirm('Delete this announcement?') && send(`${URL_BASE}/${a._id}`, { method: 'DELETE' })}>Delete</button>}
                </article>
            ))}
        </>
    );
};

export default Announcements;
