import { useState } from 'react';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label } from '../crm/shared';
import { HR } from './shared';

const STATUS = { open: 'draft', in_progress: 'draft', resolved: 'active' };
const BLANK = { category: 'payroll', subject: '', message: '', confidential: false };

const Case = ({ row, staff, send }) => {
    const [text, setText] = useState('');
    const [open, setOpen] = useState(false);
    const reply = async (status) => { if (await send(`${HR}/tickets/${row._id}/reply`, { body: { text, status } })) setText(''); };
    return (
        <section className="adm-card">
            <h2>{row.subject} {row.confidential && <Badge value="closed" label="Confidential" />}</h2>
            <p className="adm-muted">{label(row.category)} · {row.employee?.name} · <Badge value={STATUS[row.status]} label={label(row.status)} /></p>
            <button type="button" className="adm-btn" onClick={() => setOpen(!open)}>{open ? 'Hide' : `Open (${row.thread.length} message${row.thread.length > 1 ? 's' : ''})`}</button>
            {open && (
                <>
                    <ul className="hr-thread">
                        {row.thread.map((t, i) => <li key={i} className={t.staff ? 'hr-thread-staff' : ''}><strong>{t.name}{t.staff ? ' (HR)' : ''}</strong><span className="adm-sub">{new Date(t.at).toLocaleString()}</span><p>{t.text}</p></li>)}
                    </ul>
                    <Field label="Reply" full><textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
                    <div className="adm-form-actions">
                        <button type="button" className="adm-btn adm-btn--primary" disabled={!text.trim()} onClick={() => reply()}>Send reply</button>
                        {staff && !row.mine && row.status !== 'resolved' && <button type="button" className="adm-btn" onClick={() => reply('resolved')}>Send and mark resolved</button>}
                        {staff && !row.mine && row.status === 'open' && <button type="button" className="adm-btn" onClick={() => send(`${HR}/tickets/${row._id}/reply`, { body: { status: 'in_progress' } })}>Mark in progress</button>}
                    </div>
                </>
            )}
        </section>
    );
};

const Helpdesk = () => {
    const { res, error, send } = useSend(`${HR}/tickets`);
    const [form, setForm] = useState(BLANK);
    const view = res?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    return (
        <>
            <PageTitle title="HR helpdesk" sub="Ask HR a question or raise a concern. Complaints about a person are confidential by default." />
            <ErrorNote>{error}</ErrorNote>
            {view?.canFile && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/tickets`, { body: form })) setForm(BLANK); }}>
                    <h2>Raise a case</h2>
                    <div className="adm-grid">
                        <Field label="About"><select value={form.category} onChange={set('category')}>{view.categories.map((c) => <option key={c} value={c}>{c === 'it' ? 'IT or equipment' : c === 'grievance' ? 'A complaint or concern' : label(c)}</option>)}</select></Field>
                        <Field label="Subject *"><input required maxLength={160} value={form.subject} onChange={set('subject')} /></Field>
                        <Field label="Message *" full><textarea required rows={4} maxLength={2000} value={form.message} onChange={set('message')} /></Field>
                    </div>
                    <label className="crm-check"><input type="checkbox" checked={form.confidential || form.category === 'grievance'} disabled={form.category === 'grievance'} onChange={(e) => setForm((f) => ({ ...f, confidential: e.target.checked }))} /> Only senior HR can see this case</label>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Send to HR</button></div>
                </form>
            )}
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No cases" /> : view.rows.map((r) => <Case key={r._id} row={r} staff={view.staff} send={send} />)}
        </>
    );
};

export default Helpdesk;
