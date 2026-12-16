import { useState } from 'react';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { formatDate } from '../format';

const URL_BASE = '/api/admin/core/referrals';
const BLANK = { name: '', email: '', phone: '', job: '', note: '' };

const Referrals = () => {
    const { res, error, send } = useSend(URL_BASE);
    const [form, setForm] = useState(BLANK);
    const [file, setFile] = useState(null);
    const [consent, setConsent] = useState(false);
    const [done, setDone] = useState(false);
    const [picker, setPicker] = useState(0);
    const set = (key) => (e) => { setDone(false); setForm((f) => ({ ...f, [key]: e.target.value })); };

    const submit = async (e) => {
        e.preventDefault();
        const body = new FormData();
        Object.entries({ ...form, consent }).forEach(([k, v]) => body.append(k, v));
        if (file) body.append('resume', file);
        if (!await send(URL_BASE, { body })) return;
        setForm(BLANK);
        setFile(null);
        setConsent(false);
        setPicker((n) => n + 1);
        setDone(true);
    };

    return (
        <>
            <PageTitle title="Refer someone" sub="Know someone for an open job? Send us their details." />
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : (
                <>
                    <form className="adm-card adm-form" onSubmit={submit}>
                        <div className="adm-grid">
                            <Field label="Job *"><select required value={form.job} onChange={set('job')}><option value="">Choose an open job…</option>{res.jobs.map((j) => <option key={j._id} value={j._id}>{j.title} ({j.location})</option>)}</select></Field>
                            <Field label="Their name *"><input required maxLength={120} value={form.name} onChange={set('name')} /></Field>
                            <Field label="Email"><input type="email" value={form.email} onChange={set('email')} /></Field>
                            <Field label="Phone" hint="Email or phone is needed."><input maxLength={30} value={form.phone} onChange={set('phone')} /></Field>
                            <Field label="Résumé" hint="PDF or Word, up to 5 MB."><input key={picker} type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files[0] || null)} /></Field>
                            <Field label="Why them?" full><textarea rows={3} maxLength={1000} value={form.note} onChange={set('note')} /></Field>
                        </div>
                        <label className="crm-check"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} /> They agreed to me sharing their details</label>
                        {done && <p className="adm-success" role="status">Thank you. The recruitment team has it.</p>}
                        {!res.jobs.length && <p className="adm-muted">There are no open jobs right now.</p>}
                        <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Send referral</button></div>
                    </form>
                    <section className="adm-card">
                        <h2>My referrals</h2>
                        {!res.data.length ? <Empty title="None yet" /> : (
                            <div className="adm-table-wrap">
                                <table className="adm-table">
                                    <thead><tr><th scope="col">Name</th><th scope="col">Job</th><th scope="col">Sent</th><th scope="col">Progress</th></tr></thead>
                                    <tbody>{res.data.map((r) => <tr key={r._id}><td>{r.name}</td><td>{r.position}</td><td>{formatDate(r.appliedAt)}</td><td>{r.progress}</td></tr>)}</tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            )}
        </>
    );
};

export default Referrals;
