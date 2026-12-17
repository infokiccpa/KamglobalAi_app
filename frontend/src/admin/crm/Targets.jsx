import { useState } from 'react';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { thisMonth } from '../hr/shared';
import { CRM, money, useCrmMeta } from './shared';

const Targets = () => {
    const [month, setMonth] = useState(thisMonth);
    const { res, error, send } = useSend(`${CRM}/targets?month=${month}`);
    const currencies = useCrmMeta()?.currencies || ['INR'];
    const [form, setForm] = useState({ user: '', currency: 'INR', amount: '' });
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    return (
        <>
            <PageTitle title="Sales targets" sub="Value of deals created in the month, against what was set." />
            <div className="adm-filters"><input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} /></div>
            {res?.canSet && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${CRM}/targets`, { body: { ...form, month } })) setForm((f) => ({ ...f, amount: '' })); }}>
                    <h2>Set a target</h2>
                    <div className="adm-grid">
                        <Field label="Person *"><select required value={form.user} onChange={set('user')}><option value="">Choose…</option>{res.people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                        <Field label="Currency"><select value={form.currency} onChange={set('currency')}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
                        <Field label="Target *"><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save target</button></div>
                </form>
            )}
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : res.data.length === 0 ? <Empty title="No targets for this month" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Person</th><th scope="col">Target</th><th scope="col">Won</th><th scope="col">Deals</th><th scope="col">Invoiced</th><th scope="col">Reached</th></tr></thead>
                        <tbody>{res.data.map((t) => <tr key={t._id}><td className="adm-strong">{t.user}</td><td>{money(t.amount, t.currency)}</td><td>{money(t.won, t.currency)}</td><td>{t.deals}</td><td>{t.invoiced ? money(t.invoiced, t.currency) : '–'}</td><td>{t.amount ? `${Math.round((t.won / t.amount) * 100)}%` : '–'}</td></tr>)}</tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Targets;
