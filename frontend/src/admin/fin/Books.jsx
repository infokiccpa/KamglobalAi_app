import { useState } from 'react';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Field } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import RowList from './RowList';
import { FIN, amt, useFinMeta } from './shared';

const Table = ({ title, rows, columns, currency, foot }) => (
    <section className="adm-card">
        <h2>{title}</h2>
        <div className="adm-table-wrap">
            <table className="adm-table">
                <thead><tr><th scope="col">Account</th>{columns.map(([key, name]) => <th key={key} scope="col">{name}</th>)}</tr></thead>
                <tbody>
                    {rows.map((r) => <tr key={r.account}><td>{r.account}</td>{columns.map(([key]) => <td key={key}>{r[key] ? amt(r[key], currency) : '–'}</td>)}</tr>)}
                    {foot && <tr className="adm-strong"><td>{foot[0]}</td><td colSpan={columns.length}>{amt(foot[1], currency)}</td></tr>}
                </tbody>
            </table>
        </div>
    </section>
);

const JournalForm = ({ branch, accounts, send }) => {
    const blank = () => ({ date: dateInput(new Date()), memo: '', lines: [{}, {}] });
    const [form, setForm] = useState(blank);
    const options = [['', 'Account…'], ...Object.keys(accounts).map((a) => [a, a])];
    return (
        <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${FIN}/journals`, { body: { ...form, branch } })) setForm(blank()); }}>
            <h2>Journal entry</h2>
            <p className="adm-muted">For what other screens do not record: opening balances, capital, loans, depreciation, bank charges.</p>
            <div className="adm-grid">
                <Field label="Date *"><input type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} /></Field>
                <Field label="For *"><input required maxLength={200} value={form.memo} onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))} /></Field>
            </div>
            <RowList title="Entry lines" columns={[['account', 'Account', { options }], ['debit', 'Debit', { type: 'number', min: 0, step: 'any' }], ['credit', 'Credit', { type: 'number', min: 0, step: 'any' }]]} rows={form.lines} onChange={(lines) => setForm((f) => ({ ...f, lines }))} addLabel="Add line" />
            <div className="adm-form-actions"><button type="submit" className="adm-btn">Post entry</button></div>
        </form>
    );
};

const Report = ({ branch, user }) => {
    const year = new Date().getFullYear();
    const [range, setRange] = useState(() => ({ from: `${year}-01-01`, to: dateInput(new Date()) }));
    const { res, error, send } = useSend(`${FIN}/books?branch=${branch}&from=${range.from}&to=${range.to}`);
    const view = res?.data;
    const set = (key) => (e) => e.target.value && setRange((r) => ({ ...r, [key]: e.target.value }));

    return (
        <>
            <div className="adm-filters">
                <input type="date" aria-label="From" value={range.from} onChange={set('from')} />
                <input type="date" aria-label="To" value={range.to} onChange={set('to')} />
            </div>
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    {view.unconverted > 0 && <p className="adm-error" role="alert">{view.unconverted} foreign-currency record(s) are left out for want of an exchange rate.</p>}
                    <Table title={`Profit and loss, ${showDay(view.from)} – ${showDay(view.to)}`} rows={[...view.profitAndLoss.income, ...view.profitAndLoss.expense]} columns={[['amount', 'Amount']]} currency={view.currency} foot={['Profit', view.profitAndLoss.profit]} />
                    <Table title={`Balance sheet on ${showDay(view.to)}: assets`} rows={view.balanceSheet.assets} columns={[['amount', 'Amount']]} currency={view.currency} foot={['Total assets', view.balanceSheet.totalAssets]} />
                    <Table title="Balance sheet: liabilities and equity" rows={[...view.balanceSheet.liabilities, ...view.balanceSheet.equity]} columns={[['amount', 'Amount']]} currency={view.currency} foot={['Total liabilities and equity', view.balanceSheet.totalLiabilitiesAndEquity]} />
                    <Table title="Trial balance" rows={view.trial} columns={[['debit', 'Debit'], ['credit', 'Credit']]} currency={view.currency} />
                    {can(user, 'fin', 'approve') && <JournalForm branch={branch} accounts={view.accounts} send={send} />}
                </>
            )}
        </>
    );
};

const Books = ({ user }) => {
    const meta = useFinMeta();
    const [branch, setBranch] = useState('');
    const chosen = branch || meta?.branches[0]?._id;
    return (
        <>
            <PageTitle title="Books" sub="Worked out from invoices, bills, claims, payments and payroll. Have your CA confirm the treatment." />
            {meta && <div className="adm-filters"><select aria-label="Branch" value={chosen} onChange={(e) => setBranch(e.target.value)}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></div>}
            {chosen ? <Report key={chosen} branch={chosen} user={user} /> : <Spinner />}
        </>
    );
};

export default Books;
