import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can, useSession } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { HR } from './shared';

const BLANK = { title: '', body: '', branch: '' };

const Policies = () => {
    const { res, error, send } = useSend(`${HR}/policies`);
    const meta = useAdminData(can(useSession()?.user, 'hrm', 'write') ? `${HR}/meta` : null).data?.data;
    const [form, setForm] = useState(BLANK);
    const [editing, setEditing] = useState(null);
    const [again, setAgain] = useState(true);
    const [open, setOpen] = useState('');
    const view = res?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const submit = async (e) => {
        e.preventDefault();
        const saved = await send(`${HR}/policies${editing ? `/${editing}` : ''}`, { method: editing ? 'PATCH' : 'POST', body: { ...form, again } });
        if (saved) { setForm(BLANK); setEditing(null); }
    };

    return (
        <>
            <PageTitle title="Policies" sub="Company policies to read and acknowledge." />
            <ErrorNote>{error}</ErrorNote>
            {view?.manage && (
                <form className="adm-card adm-form" onSubmit={submit}>
                    <h2>{editing ? 'Change policy' : 'Add a policy'}</h2>
                    <div className="adm-grid">
                        <Field label="Title *"><input required maxLength={120} value={form.title} onChange={set('title')} /></Field>
                        <Field label="For"><select value={form.branch} onChange={set('branch')}><option value="">Everyone</option>{(meta?.branches || []).map((b) => <option key={b._id} value={b._id}>{b.name} only</option>)}</select></Field>
                        <Field label="Policy text *" full><textarea required rows={10} maxLength={30000} value={form.body} onChange={set('body')} /></Field>
                    </div>
                    {editing && <label className="crm-check"><input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} /> If the wording changed, everyone must acknowledge it again</label>}
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn adm-btn--primary">{editing ? 'Save changes' : 'Add policy'}</button>
                        {editing && <button type="button" className="adm-btn" onClick={() => { setEditing(null); setForm(BLANK); }}>Cancel</button>}
                    </div>
                </form>
            )}
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No policies yet" /> : view.rows.map((p) => (
                <section className="adm-card" key={p._id}>
                    <h2>{p.title} <span className="adm-sub">version {p.version}{p.branch ? ` · ${p.branch.name}` : ''}</span></h2>
                    {!p.active && <Badge value="closed" label="Switched off" />}
                    {view.canFile && p.active && <p>{p.acknowledged ? <Badge value="active" label="You have acknowledged this version" /> : <Badge value="draft" label="Waiting for you" />}</p>}
                    <div className="adm-form-actions">
                        <button type="button" className="adm-btn" onClick={() => setOpen(open === p._id ? '' : p._id)}>{open === p._id ? 'Hide' : 'Read'}</button>
                        {view.canFile && p.active && !p.acknowledged && <button type="button" className="adm-btn adm-btn--primary" onClick={() => send(`${HR}/policies/${p._id}/acknowledge`)}>I have read and agree</button>}
                        {view.manage && <button type="button" className="adm-btn" onClick={() => { setEditing(p._id); setForm({ title: p.title, body: p.body, branch: p.branch?._id || '' }); window.scrollTo(0, 0); }}>Change</button>}
                        {view.manage && <button type="button" className="adm-btn" onClick={() => send(`${HR}/policies/${p._id}`, { method: 'PATCH', body: { active: !p.active } })}>{p.active ? 'Switch off' : 'Switch on'}</button>}
                    </div>
                    {open === p._id && <p className="hr-letter">{p.body}</p>}
                    {view.manage && <p className="adm-muted">Acknowledged by {p.signed} of {p.total}.{p.pending.length > 0 && ` Still to do: ${p.pending.join(', ')}.`}</p>}
                </section>
            ))}
        </>
    );
};

export default Policies;
