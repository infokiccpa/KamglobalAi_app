import { useState } from 'react';
import { adminRequest, can, isSuperAdmin } from '../session';
import { PageTitle, Spinner, ErrorNote, Field } from '../AdminUi';
import ModuleAccess from '../core/ModuleAccess';
import { FIN, useFinMeta } from './shared';
import RowList from './RowList';
import Rates from './Rates';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const CompanyForm = ({ branch, company }) => {
    const [form, setForm] = useState(() => ({ ...company, taxRates: company.taxRates.join(', ') }));
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const input = (key, title, props, hint) => <Field label={title} hint={hint}><input value={form[key] ?? ''} onChange={set(key)} {...props} /></Field>;
    const area = (key, title, hint) => <Field label={title} hint={hint} full><textarea rows={2} value={form[key] || ''} onChange={set(key)} /></Field>;

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setSaved(false);
        const taxRates = String(form.taxRates).split(',').map((r) => r.trim()).filter(Boolean).map(Number);
        try {
            await adminRequest(`${FIN}/company/${branch._id}`, { method: 'PUT', body: { ...form, taxRates } });
            setSaved(true);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{branch.name} company</h2>
            <p className="adm-muted">These appear on this branch’s invoices. Ask your CA to confirm the tax details.</p>
            <div className="adm-grid">
                {input('legalName', 'Legal name *', { required: true, maxLength: 200 })}
                {input('taxId', branch.country === 'IN' ? 'GSTIN' : 'Tax / registration number', { maxLength: 30 })}
                {branch.country === 'IN' && input('state', 'State', { maxLength: 60 }, 'Used to choose between CGST + SGST and IGST.')}
                {input('city', 'City', { maxLength: 60 })}
                {input('pincode', 'PIN / postal code', { maxLength: 10 })}
                {input('email', 'Email', { type: 'email' })}
                {input('phone', 'Phone', { type: 'tel' })}
                {input('prefix', 'Number prefix *', { required: true, maxLength: 6 }, 'Invoices are numbered prefix/year/0001.')}
                <Field label="Financial year starts">
                    <select value={form.fiscalStartMonth} onChange={set('fiscalStartMonth')}>
                        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                    </select>
                </Field>
                {input('dueDays', 'Payment due after (days)', { type: 'number', min: 0, max: 365 })}
                {input('taxRates', 'Tax rates offered (%)', {}, 'Separate with commas.')}
                {input('lockedThrough', 'Books closed up to', { type: 'date' }, 'Nothing on or before this date can be added or changed.')}
                {area('address', 'Address')}
                {area('bankDetails', 'Bank details for payment')}
                {branch.country === 'IN' && area('exportNote', 'Note on export invoices', 'For example your LUT number and wording.')}
                {area('terms', 'Standard terms')}
                {input('managerClaimLimit', `Manager may approve claims up to (${branch.currency})`, { type: 'number', min: 0, step: 'any' }, 'Larger claims need Finance. 0 means no limit.')}
                {input('billApprovalAbove', `Vendor bills above this wait for approval (${branch.currency})`, { type: 'number', min: 0, step: 'any' }, 'Someone else has to approve them before they can be paid. 0 means no approval step.')}
                {input('issueLimit', `Finance may issue documents up to (${branch.currency})`, { type: 'number', min: 0, step: 'any' }, 'Larger ones need a Super Admin. 0 means no limit.')}
            </div>
            <label className="crm-check"><input type="checkbox" checked={Boolean(form.fxGainLoss)} onChange={(e) => setForm((f) => ({ ...f, fxGainLoss: e.target.checked }))} /> Work out exchange gain or loss when a foreign payment arrives at a different rate than the invoice (needs exchange rates for the payment days)</label>
            <RowList
                title={`${branch.name} expense categories`}
                hint="Offered on claims, bills and budgets. Leave empty to use the built-in list."
                columns={[['name', 'Category', { maxLength: 60 }]]}
                rows={form.expenseCategories || []}
                onChange={(expenseCategories) => setForm((f) => ({ ...f, expenseCategories }))}
                addLabel="Add category"
            />
            <RowList
                title={`${branch.name} payment methods`}
                hint="Offered when recording a payment. Leave empty to use the built-in list."
                columns={[['name', 'Method', { maxLength: 40 }]]}
                rows={form.paymentMethods || []}
                onChange={(paymentMethods) => setForm((f) => ({ ...f, paymentMethods }))}
                addLabel="Add method"
            />
            <RowList
                title={`${branch.name} TDS sections`}
                hint="Sections your CA tells you to use. The rate and threshold are shown as a reminder when recording a payment; nothing is deducted by itself."
                columns={[['code', 'Section', { maxLength: 20 }], ['label', 'What it covers', { maxLength: 100 }], ['rate', 'Usual rate %', { type: 'number', min: 0, max: 100, step: 'any' }], ['threshold', 'Threshold', { type: 'number', min: 0, step: 'any' }]]}
                rows={form.tdsSections || []}
                onChange={(tdsSections) => setForm((f) => ({ ...f, tdsSections }))}
                addLabel="Add section"
            />
            <RowList
                title={`${branch.name} services`}
                hint="Picking one on an invoice line fills in its code, rate and tax."
                columns={[['name', 'Service'], ['hsn', 'HSN/SAC', { maxLength: 10 }], ['rate', 'Rate', { type: 'number', min: 0, step: 'any' }], ['taxRate', 'Tax %', { type: 'number', min: 0, max: 100, step: 'any' }]]}
                rows={form.services || []}
                onChange={(services) => setForm((f) => ({ ...f, services }))}
                addLabel="Add service"
            />
            <RowList
                title={`${branch.name} bank accounts`}
                hint="Choose one on an invoice to print it instead of the standard bank details."
                columns={[['label', 'Short name', { maxLength: 60 }], ['details', 'Bank, account number, IFSC or SWIFT', { maxLength: 600 }]]}
                rows={form.bankAccounts || []}
                onChange={(bankAccounts) => setForm((f) => ({ ...f, bankAccounts }))}
                addLabel="Add bank account"
            />
            <ErrorNote>{error}</ErrorNote>
            {saved && <p className="adm-success" role="status">Saved.</p>}
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save {branch.name}</button></div>
        </form>
    );
};

// Locks the books up to the end of a year after checking nothing is left open.
const YearEnd = ({ branch }) => {
    const [through, setThrough] = useState('');
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const run = async (apply, force) => {
        setError('');
        try {
            setResult((await adminRequest(`${FIN}/year-end`, { body: { branch: branch._id, through, apply, force } })).data);
        } catch (err) {
            setError(err.message);
        }
    };
    return (
        <section className="adm-card adm-form">
            <h2>{branch.name}: close the year</h2>
            <p className="adm-muted">Checks for open drafts, bills waiting for approval, undecided claims and missing exchange rates, then closes the books up to the day. Profit is carried forward by the books on their own. Closing cannot be undone from here, but a Super Admin can change “Books closed up to” above.</p>
            <div className="adm-grid"><Field label="Last day of the year"><input type="date" value={through} onChange={(e) => { setThrough(e.target.value); setResult(null); }} /></Field></div>
            <ErrorNote>{error}</ErrorNote>
            {result && (
                <div role="status">
                    <p>{result.closed ? 'The books are closed.' : 'Check result'}: profit {result.summary.from} to {result.summary.through} is {result.summary.profit}.</p>
                    {result.problems.length > 0 && <ul>{result.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
                </div>
            )}
            <div className="adm-form-actions">
                <button type="button" className="adm-btn" disabled={!through} onClick={() => run(false)}>Check</button>
                <button type="button" className="adm-btn adm-btn--primary" disabled={!through || (result && result.problems.length > 0)} onClick={() => window.confirm(`Close the books of ${branch.name} up to ${through}?`) && run(true)}>Close the year</button>
                {result && result.problems.length > 0 && !result.closed && <button type="button" className="adm-btn adm-danger" onClick={() => window.confirm('Close anyway, with the problems listed?') && run(true, true)}>Close anyway</button>}
            </div>
        </section>
    );
};

const FinSettings = ({ user }) => {
    const meta = useFinMeta();
    return (
        <>
            <PageTitle title="Finance settings" sub="Company details, tax rates, numbering and who may use Finance." />
            {isSuperAdmin(user) && (
                <ModuleAccess
                    module="fin"
                    ariaName="Finance"
                    title="Who can use Finance"
                    help="“Add and edit” prepares documents and records payments. “Approve” issues and cancels them and changes these settings. Expense claims can also be approved by the employee’s manager."
                    permissionLabels={{ view: 'View', edit: 'Add and edit', approve: 'Approve', export: 'Registers' }}
                    scopeLabels={{ branch: 'Their branch', all: 'All branches' }}
                    scopeTitle="Which branches"
                />
            )}
            {!meta ? <Spinner /> : can(user, 'fin', 'approve') && meta.branches.map((b) => <div key={b._id}><CompanyForm branch={b} company={meta.companies.find((c) => c.branch === b._id)} /><YearEnd branch={b} /></div>)}
            {meta && <Rates user={user} meta={meta} />}
        </>
    );
};

export default FinSettings;
