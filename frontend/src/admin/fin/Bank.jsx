import { useState } from 'react';
import { useSend, readSheet } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Badge, Field } from '../AdminUi';
import { showDay } from '../hr/shared';
import { FIN, amt, useFinMeta } from './shared';

const Statement = ({ branch, edit }) => {
    const { res, error, send } = useSend(`${FIN}/bank?branch=${branch}`);
    const [message, setMessage] = useState('');
    const [fileError, setFileError] = useState('');
    const view = res?.data;

    // Accepts one signed "amount" column, or separate "credit" and "debit" columns.
    const load = async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        setMessage('');
        setFileError('');
        try {
            const rows = (await readSheet(file)).map((r) => ({ date: r.date, description: r.description || r.narration, amount: r.amount || r.credit || (r.debit ? `-${r.debit}` : '') }));
            const done = await send(`${FIN}/bank/import`, { body: { branch, rows } });
            if (done) setMessage(`Added ${done.data.added} line(s), matched ${done.data.matched}.${done.data.skipped ? ` ${done.data.skipped} row(s) could not be read.` : ''}`);
        } catch (err) {
            setFileError(err.message);
        }
    };
    const update = (line, body) => send(`${FIN}/bank/${line._id}`, { method: 'PATCH', body });

    return (
        <>
            {edit && (
                <section className="adm-card">
                    <h2>Import a statement</h2>
                    <p className="adm-muted">CSV or Excel with date (YYYY-MM-DD), description and amount (money out negative), or credit and debit columns.</p>
                    <input type="file" accept=".csv,.xlsx,.xls" aria-label="Statement file" onChange={load} />
                    {message && <p className="adm-success" role="status">{message}</p>}
                </section>
            )}
            <ErrorNote>{error || fileError}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    {view.lines.length === 0 ? <Empty title="No statement lines yet" /> : (
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead><tr><th scope="col">Date</th><th scope="col">Statement</th><th scope="col">Amount</th><th scope="col">State</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                                <tbody>
                                    {view.lines.map((l) => (
                                        <tr key={l._id}>
                                            <td>{showDay(l.date)}</td><td>{l.description}<span className="adm-sub">{l.note}</span></td><td>{amt(l.amount, l.currency)}</td>
                                            <td><Badge value={l.payment || l.note ? 'active' : 'draft'} label={l.payment ? 'Matched' : l.note ? 'Explained' : 'Not matched'} /></td>
                                            <td className="adm-actions">
                                                {edit && !l.payment && !l.note && (
                                                    <>
                                                        <select aria-label={`Match ${l.description} with`} value="" onChange={(e) => update(l, { payment: e.target.value })}>
                                                            <option value="" disabled>Match with…</option>
                                                            {view.unmatched.filter((p) => p.amount === l.amount).map((p) => <option key={p._id} value={p._id}>{p.date} {p.what}</option>)}
                                                        </select>
                                                        <button type="button" onClick={() => { const note = window.prompt('What is this line? For example: bank charges'); if (note) update(l, { note }); }}>Explain</button>
                                                    </>
                                                )}
                                                {edit && (l.payment || l.note) && <button type="button" onClick={() => update(l, {})}>Undo</button>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {view.unmatched.length > 0 && (
                        <section className="adm-card">
                            <h2>Recorded here, not yet seen on a statement</h2>
                            <ul>{view.unmatched.map((p) => <li key={p._id}>{showDay(p.date)} · {p.what} · {amt(p.amount, p.currency)}</li>)}</ul>
                        </section>
                    )}
                </>
            )}
        </>
    );
};

const Rules = ({ branch, edit }) => {
    const { res, error, send } = useSend(`${FIN}/bank-rules?branch=${branch}`);
    const [form, setForm] = useState({ contains: '', note: '' });
    const rules = res?.data || [];
    return (
        <section className="adm-card adm-form">
            <h2>Rules for imported lines</h2>
            <p className="adm-muted">When a statement line’s description contains these words, its note is filled in on import, so charges and interest are not left unmatched.</p>
            <ErrorNote>{error}</ErrorNote>
            <ul>{rules.map((r) => <li key={r._id}>“{r.contains}” → {r.note} {edit && <button type="button" className="adm-link" onClick={() => send(`${FIN}/bank-rules/${r._id}`, { method: 'DELETE' })}>Remove</button>}</li>)}</ul>
            {edit && (
                <>
                    <div className="adm-grid">
                        <Field label="Description contains"><input maxLength={60} value={form.contains} onChange={(e) => setForm((f) => ({ ...f, contains: e.target.value }))} /></Field>
                        <Field label="Note to set"><input maxLength={200} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="button" className="adm-btn" disabled={!form.contains.trim() || !form.note.trim()} onClick={async () => { if (await send(`${FIN}/bank-rules`, { body: { branch, ...form } })) setForm({ contains: '', note: '' }); }}>Add rule</button></div>
                </>
            )}
        </section>
    );
};

const Bank = ({ user }) => {
    const meta = useFinMeta();
    const [branch, setBranch] = useState('');
    const chosen = branch || meta?.branches[0]?._id;
    return (
        <>
            <PageTitle title="Bank reconciliation" sub="Check the statement against the money recorded." />
            {meta && <div className="adm-filters"><select aria-label="Branch" value={chosen} onChange={(e) => setBranch(e.target.value)}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></div>}
            {chosen ? <Statement key={chosen} branch={chosen} edit={can(user, 'fin', 'write')} /> : <Spinner />}
            {chosen && <Rules key={`rules-${chosen}`} branch={chosen} edit={can(user, 'fin', 'write')} />}
        </>
    );
};

export default Bank;
