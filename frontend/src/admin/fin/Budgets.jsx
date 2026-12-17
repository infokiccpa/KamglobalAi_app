import { useState } from 'react';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { showDay } from '../hr/shared';
import { FIN, amt, useFinMeta, useFinLists } from './shared';

const BLANK = { branch: '', category: '', department: '', from: '', to: '', amount: '' };

const Budgets = ({ user }) => {
    const { categories } = useFinLists();
    const meta = useFinMeta();
    const { res, error, send } = useSend(`${FIN}/budgets`);
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const approve = can(user, 'fin', 'approve');

    return (
        <>
            <PageTitle title="Budgets" sub="Spending from approved claims and vendor bills of the same category." />
            {approve && meta && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${FIN}/budgets`, { body: { ...form, branch: form.branch || meta.branches[0]?._id } })) setForm(BLANK); }}>
                    <h2>Set a budget</h2>
                    <div className="adm-grid">
                        <Field label="Branch"><select value={form.branch} onChange={set('branch')}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                        <Field label="Category *"><input required maxLength={60} list="fin-categories" value={form.category} onChange={set('category')} /></Field>
                        <Field label="Department" hint="With a department, only that team’s claims count."><input maxLength={80} value={form.department} onChange={set('department')} /></Field>
                        <Field label="From *"><input type="date" required value={form.from} onChange={set('from')} /></Field>
                        <Field label="To *"><input type="date" required value={form.to} onChange={set('to')} /></Field>
                        <Field label="Amount *"><input type="number" min="0" step="any" required value={form.amount} onChange={set('amount')} /></Field>
                    </div>
                    <datalist id="fin-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save budget</button></div>
                </form>
            )}
            <ErrorNote>{error}</ErrorNote>
            {!res ? <Spinner /> : res.data.length === 0 ? <Empty title="No budgets yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Category</th><th scope="col">Period</th><th scope="col">Budget</th><th scope="col">Spent</th><th scope="col">Left</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {res.data.map((b) => (
                                <tr key={b._id}>
                                    <td className="adm-strong">{b.category}<span className="adm-sub">{b.department}</span></td>
                                    <td>{showDay(b.from)} – {showDay(b.to)}</td>
                                    <td>{amt(b.amount, b.currency)}</td><td>{amt(b.spent, b.currency)}</td>
                                    <td className={b.spent > b.amount ? 'adm-danger' : ''}>{amt(b.amount - b.spent, b.currency)}</td>
                                    <td className="adm-actions">{approve && <button type="button" className="adm-danger" onClick={() => window.confirm('Remove this budget?') && send(`${FIN}/budgets/${b._id}`, { method: 'DELETE' })}>Remove</button>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Budgets;
