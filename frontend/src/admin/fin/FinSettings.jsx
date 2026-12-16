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
                {input('issueLimit', `Finance may issue documents up to (${branch.currency})`, { type: 'number', min: 0, step: 'any' }, 'Larger ones need a Super Admin. 0 means no limit.')}
            </div>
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
            {!meta ? <Spinner /> : can(user, 'fin', 'approve') && meta.branches.map((b) => <CompanyForm key={b._id} branch={b} company={meta.companies.find((c) => c.branch === b._id)} />)}
            {meta && <Rates user={user} meta={meta} />}
        </>
    );
};

export default FinSettings;
