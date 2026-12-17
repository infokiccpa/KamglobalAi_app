import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { useSend } from '../useSend';
import { can, downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { showDay } from '../hr/shared';
import { FIN, amt, useFinMeta } from './shared';

const today = () => new Date().toISOString().slice(0, 10);
const yearStart = () => `${today().slice(0, 4)}-01-01`;

const Table = ({ head, rows, foot }) => (
    <div className="adm-table-wrap">
        <table className="adm-table">
            <thead><tr>{head.map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead>
            <tbody>
                {rows.map((r, i) => <tr key={i}>{r.map((c, n) => <td key={n}>{c}</td>)}</tr>)}
                {foot && <tr>{foot.map((c, n) => <th scope={n ? undefined : 'row'} key={n}>{c}</th>)}</tr>}
            </tbody>
        </table>
    </div>
);

const Statement = () => {
    const parties = useAdminData(`${FIN}/parties?kind=customer`).data?.data || [];
    const vendors = useAdminData(`${FIN}/parties?kind=vendor`).data?.data || [];
    const [party, setParty] = useState('');
    const [from, setFrom] = useState(yearStart);
    const [to, setTo] = useState(today);
    const { data, error } = useAdminData(party ? `${FIN}/statement?party=${party}&from=${from}&to=${to}` : null);
    const view = data?.data;
    return (
        <section className="adm-card">
            <h2>Customer or vendor statement</h2>
            <div className="adm-filters fin-noprint">
                <Field label="Party"><select value={party} onChange={(e) => setParty(e.target.value)}><option value="">Choose…</option><optgroup label="Customers">{parties.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</optgroup><optgroup label="Vendors">{vendors.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</optgroup></select></Field>
                <Field label="From"><input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
                <Field label="To"><input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {party && !view && !error && <Spinner />}
            {view && (Object.keys(view.currencies).length === 0 ? <Empty title="Nothing recorded for this party" /> : (
                <>
                    <p><strong>{view.party.name}</strong>{view.party.taxId ? ` · ${view.party.taxId}` : ''} · {showDay(view.from)} to {showDay(view.to)}. {view.party.kind === 'customer' ? 'A positive balance is what they owe you.' : 'A positive balance is what you owe them.'}</p>
                    {Object.entries(view.currencies).map(([currency, c]) => (
                        <Table key={currency} head={[`${currency}`, 'Reference', 'Detail', 'Debit', 'Credit', 'Balance']}
                            rows={[['Opening', '', '', '', '', amt(c.opening, currency)], ...c.rows.map((r) => [showDay(r.date), r.ref, r.text, r.debit ? amt(r.debit, currency) : '', r.credit ? amt(r.credit, currency) : '', amt(r.balance, currency)])]}
                            foot={['Closing balance', '', '', '', '', amt(c.closing, currency)]} />
                    ))}
                    <div className="adm-form-actions fin-noprint"><button type="button" className="adm-btn" onClick={() => window.print()}>Print or save as PDF</button></div>
                </>
            ))}
        </section>
    );
};

const Ageing = ({ branches }) => {
    const [kind, setKind] = useState('customer');
    const [branch, setBranch] = useState('');
    const [asOf, setAsOf] = useState(today);
    const { data, error } = useAdminData(`${FIN}/ageing?kind=${kind}&asOf=${asOf}${branch ? `&branch=${branch}` : ''}`);
    const view = data?.data;
    return (
        <section className="adm-card">
            <h2>Who owes what, by age</h2>
            <div className="adm-filters">
                <Field label="Show"><select value={kind} onChange={(e) => setKind(e.target.value)}><option value="customer">Customers owing us</option><option value="vendor">Vendors we owe</option></select></Field>
                <Field label="Branch"><select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All</option>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="As of"><input type="date" value={asOf} onChange={(e) => e.target.value && setAsOf(e.target.value)} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="Nothing outstanding" /> : (
                <Table head={['Party', 'Currency', ...view.buckets, 'Total']}
                    rows={view.rows.map((r) => [r.party, r.currency, ...r.buckets.map((v) => (v ? amt(v, r.currency) : '–')), amt(r.total, r.currency)])}
                    foot={view.totals.length === 1 ? ['Total', view.totals[0].currency, ...view.totals[0].buckets.map((v) => amt(v, view.totals[0].currency)), amt(view.totals[0].total, view.totals[0].currency)] : null} />
            )}
            {view?.totals.length > 1 && <ul>{view.totals.map((t) => <li key={t.currency}>{t.currency} total: {amt(t.total, t.currency)}</li>)}</ul>}
            <p className="adm-muted">Counted from the due date. Payments and credit notes made after the chosen day are not taken off.</p>
        </section>
    );
};

const Gst = ({ branches }) => {
    const [branch, setBranch] = useState('');
    const [from, setFrom] = useState(() => `${today().slice(0, 7)}-01`);
    const [to, setTo] = useState(today);
    const chosen = branch || branches[0]?._id || '';
    const query = chosen ? `${FIN}/gst?branch=${chosen}&from=${from}&to=${to}` : null;
    const { data, error } = useAdminData(query);
    const [problem, setProblem] = useState('');
    const view = data?.data;
    const csv = (section) => downloadFile(`${query}&section=${section}`, `gst-${section}.csv`).catch((e) => setProblem(e.message));
    return (
        <section className="adm-card">
            <h2>GST working summary</h2>
            <p className="adm-muted">Prepared from issued invoices, credit notes and vendor bills so your CA can fill the GSTR-1 and GSTR-3B. It is not the portal’s upload file, and rates and input credit rules are for your CA to confirm.</p>
            <div className="adm-filters">
                <Field label="Branch"><select value={chosen} onChange={(e) => setBranch(e.target.value)}>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="From"><input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
                <Field label="To"><input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
            </div>
            <ErrorNote>{error || problem}</ErrorNote>
            {!view ? (query ? <Spinner /> : null) : (
                <>
                    <Table head={['Output tax', 'Input tax on bills', 'Net payable']} rows={[[amt(view.summary.outputTax, view.currency), amt(view.summary.inputTax, view.currency), amt(view.summary.netPayable, view.currency)]]} />
                    {view.summary.otherCurrencyDocuments > 0 && <p className="adm-muted">{view.summary.otherCurrencyDocuments} document(s) in another currency are listed but not in these totals.</p>}
                    {view.summary.billsWithoutVendorId > 0 && <p className="adm-muted">{view.summary.billsWithoutVendorId} bill(s) with tax have a vendor without a GSTIN: input credit may not be allowed.</p>}
                    <h3>Tax by type and rate</h3>
                    <Table head={['Type', 'Rate', 'Taxable', 'Tax']} rows={view.sections.rates.map((r) => [r.taxType, `${r.rate}%`, amt(r.taxable, r.currency), amt(r.tax, r.currency)])} />
                    <h3>Codes (HSN/SAC)</h3>
                    <Table head={['Code', 'Quantity', 'Taxable', 'Tax']} rows={view.sections.hsn.map((r) => [r.hsn, r.qty, amt(r.taxable, r.currency), amt(r.tax, r.currency)])} />
                    <div className="adm-form-actions">
                        {[['b2b', 'Registered buyers (B2B)'], ['b2c', 'Unregistered buyers (B2C)'], ['exports', 'Exports'], ['rates', 'Tax by rate'], ['hsn', 'HSN summary'], ['purchases', 'Purchases']].map(([s, text]) => <button key={s} type="button" className="adm-btn" onClick={() => csv(s)}>{text} CSV</button>)}
                    </div>
                </>
            )}
        </section>
    );
};

const Tds = ({ branches, edit, approve }) => {
    const [branch, setBranch] = useState('');
    const [from, setFrom] = useState(yearStart);
    const [to, setTo] = useState(today);
    const chosen = branch || branches[0]?._id || '';
    const { res, error, send } = useSend(chosen ? `${FIN}/tds?branch=${chosen}&from=${from}&to=${to}` : null);
    const [form, setForm] = useState({ date: today(), amount: '', section: '', period: '', challan: '', bsr: '' });
    const view = res?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    return (
        <section className="adm-card adm-form">
            <h2>Tax deducted at source (TDS)</h2>
            <p className="adm-muted">What customers deducted from your payments (to match with Form 26AS), what you deducted from vendors, and what you have deposited. The sections are as you enter them when recording payments; confirm them with your CA.</p>
            <div className="adm-filters">
                <Field label="Branch"><select value={chosen} onChange={(e) => setBranch(e.target.value)}>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="From"><input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
                <Field label="To"><input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    <Table head={['Deducted by customers', 'Deducted from vendors', 'Deposited', 'Still to deposit (to this date)']} rows={[[amt(view.summary.deducted, view.currency), amt(view.summary.withheld, view.currency), amt(view.summary.deposited, view.currency), amt(view.summary.stillToDeposit, view.currency)]]} />
                    <h3>Deducted from vendors</h3>
                    {view.sections.withheld.length ? <Table head={['Date', 'Bill', 'Vendor', 'PAN / tax ID', 'Section', 'TDS']} rows={view.sections.withheld.map((r) => [showDay(r.date), r.bill, r.vendor, r.vendorTaxId, r.section, amt(r.tds, view.currency)])} /> : <p className="adm-muted">None in this period.</p>}
                    <h3>Deducted by customers</h3>
                    {view.sections.deducted.length ? <Table head={['Date', 'Invoice', 'Customer', 'PAN / tax ID', 'Section', 'TDS']} rows={view.sections.deducted.map((r) => [showDay(r.date), r.invoice, r.customer, r.customerTaxId, r.section, amt(r.tds, view.currency)])} /> : <p className="adm-muted">None in this period.</p>}
                    <h3>Deposits made</h3>
                    {view.sections.deposits.length ? <Table head={['Date', 'For month', 'Section', 'Challan', 'BSR', 'Amount', '']} rows={view.sections.deposits.map((r) => [showDay(r.date), r.period, r.section, r.challan, r.bsr, amt(r.amount, view.currency), approve ? <button type="button" className="adm-link" key={r._id} onClick={() => window.confirm('Remove this deposit?') && send(`${FIN}/tds/deposits/${r._id}`, { method: 'DELETE' })}>Remove</button> : ''])} /> : <p className="adm-muted">None in this period.</p>}
                    {approve && (
                        <>
                            <h3>Record a deposit</h3>
                            <div className="adm-grid">
                                <Field label="Date *"><input type="date" value={form.date} onChange={set('date')} /></Field>
                                <Field label="Amount *"><input type="number" min="0" step="any" value={form.amount} onChange={set('amount')} /></Field>
                                <Field label="Section"><input maxLength={20} value={form.section} onChange={set('section')} /></Field>
                                <Field label="For month"><input type="month" value={form.period} onChange={set('period')} /></Field>
                                <Field label="Challan number"><input maxLength={60} value={form.challan} onChange={set('challan')} /></Field>
                                <Field label="BSR code"><input maxLength={20} value={form.bsr} onChange={set('bsr')} /></Field>
                            </div>
                            <div className="adm-form-actions"><button type="button" className="adm-btn adm-btn--primary" disabled={!form.amount} onClick={async () => { if (await send(`${FIN}/tds/deposits`, { body: { branch: chosen, ...form } })) setForm((f) => ({ ...f, amount: '', challan: '', bsr: '' })); }}>Record deposit</button></div>
                        </>
                    )}
                    {edit && <p className="adm-muted">Deposits are posted to the books (TDS payable against bank). Payroll TDS on salaries is separate and is under Statutory statements in Payroll.</p>}
                </>
            )}
        </section>
    );
};

const Projects = ({ branches }) => {
    const [branch, setBranch] = useState('');
    const [from, setFrom] = useState(yearStart);
    const [to, setTo] = useState(today);
    const chosen = branch || branches[0]?._id || '';
    const { data, error } = useAdminData(chosen ? `${FIN}/projects?branch=${chosen}&from=${from}&to=${to}` : null);
    const view = data?.data;
    return (
        <section className="adm-card">
            <h2>Profit by project</h2>
            <p className="adm-muted">Income is invoices less credit notes before tax; cost is vendor bills before tax. Name the project on the invoice or bill. Salaries and claims are not split by project; approved timesheet hours are shown beside for comparison (use the same project name).</p>
            <div className="adm-filters">
                <Field label="Branch"><select value={chosen} onChange={(e) => setBranch(e.target.value)}>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                <Field label="From"><input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
                <Field label="To"><input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No income or cost in this period" /> : (
                <Table head={['Project', 'Income', 'Cost', 'Profit', 'Approved hours']} rows={view.rows.map((r) => [r.project, amt(r.income, view.currency), amt(r.cost, view.currency), amt(r.profit, view.currency), r.hours || '–'])} />
            )}
            {view?.skippedWithoutRate > 0 && <p className="adm-muted">{view.skippedWithoutRate} foreign-currency item(s) have no exchange rate and are left out.</p>}
        </section>
    );
};

const TABS = [['statement', 'Statements'], ['ageing', 'Ageing'], ['gst', 'GST'], ['tds', 'TDS'], ['projects', 'Projects']];

const Reports = ({ user }) => {
    const meta = useFinMeta();
    const [tab, setTab] = useState('statement');
    const branches = meta?.branches || [];
    return (
        <>
            <PageTitle title="Finance reports" sub="Statements, ageing, GST and TDS summaries, and profit by project." />
            <div className="adm-filters fin-noprint" role="tablist" aria-label="Report">
                {TABS.filter(([key]) => key !== 'gst' || can(user, 'fin', 'export')).map(([key, text]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={`adm-btn${tab === key ? ' adm-btn--primary' : ''}`} onClick={() => setTab(key)}>{text}</button>)}
            </div>
            {!meta ? <Spinner /> : (
                <>
                    {tab === 'statement' && <Statement />}
                    {tab === 'ageing' && <Ageing branches={branches} />}
                    {tab === 'gst' && <Gst branches={branches} />}
                    {tab === 'tds' && <Tds branches={branches} edit={can(user, 'fin', 'write')} approve={can(user, 'fin', 'approve')} />}
                    {tab === 'projects' && <Projects branches={branches} />}
                </>
            )}
        </>
    );
};

export default Reports;
