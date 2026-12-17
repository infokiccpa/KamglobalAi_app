import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSend } from '../useSend';
import { can, isSuperAdmin } from '../session';
import { PageTitle, Spinner, ErrorNote, Field } from '../AdminUi';
import ModuleAccess from '../core/ModuleAccess';
import RowList from '../fin/RowList';
import { amt } from '../fin/shared';
import { thisMonth } from '../hr/shared';
import { PAY } from './Payroll';
import { LINE_COLUMNS } from './columns';

const amountBox = { type: 'number', min: 0, step: 'any' };
const RULE_COLUMNS = [
    ['name', 'Rule name', { maxLength: 80 }],
    ['payer', 'Paid by', { options: [['employee', 'Employee'], ['employer', 'Employer']] }],
    ['base', 'Percent of', { options: [['basic', 'Basic'], ['gross', 'Gross']] }],
    ['percent', 'Percent', amountBox], ['fixed', 'Fixed amount', amountBox], ['ceiling', 'Ceiling on base', amountBox],
    ['grossFrom', 'If gross from', amountBox], ['grossUpTo', 'If gross up to', amountBox],
];
const GRATUITY = [['daysFirst', 'Days of basic per year, first tier'], ['tierYears', 'Years in the first tier'], ['daysAfter', 'Days per year after that'], ['monthDays', 'Days counted as a month'], ['minYears', 'Years needed to qualify']];

const TAX_COLUMNS = [['percent', 'Tax percent', amountBox], ['upTo', 'Yearly pay up to (empty = and above)', amountBox]];
const TAX_FIELDS = [['standardDeduction', 'Standard deduction per year'], ['rebateUpTo', 'No tax if yearly taxable pay is up to'], ['cessPercent', 'Cess percent on the tax'], ['fyStartMonth', 'Tax year starts in month (1–12, empty = April for India)']];

const Rules = ({ view, send }) => {
    const [form, setForm] = useState(() => view.settings);
    const [saved, setSaved] = useState(false);
    const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setSaved(false); };
    const submit = async (e) => {
        e.preventDefault();
        if (await send(`${PAY}/settings/${view.branch}`, { method: 'PUT', body: form })) setSaved(true);
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Rules for this branch</h2>
            <p className="adm-muted">Nothing is filled in. Ask your CA (India) or consultant (Kuwait) for PF, ESI, professional tax, PIFSS, TDS and end-of-service figures.</p>
            <div className="adm-grid">
                <Field label="Days in a month for unpaid days">
                    <select value={form.divisor} onChange={(e) => set('divisor', e.target.value)}>
                        <option value="calendar">Calendar days</option><option value="working">Working days</option><option value="26">26</option><option value="30">30</option>
                    </select>
                </Field>
            </div>
            <label className="crm-check"><input type="checkbox" checked={form.deductAbsent} onChange={(e) => set('deductAbsent', e.target.checked)} /> Cut pay for days marked absent in attendance (unpaid leave is always cut)</label>
            <div className="adm-grid">
                <Field label="Overtime pay: times the hourly rate" hint="Hourly rate = basic ÷ days in month ÷ hours per day. 0 = overtime is not paid with salary."><input type="number" min="0" max="10" step="any" value={form.overtime?.multiplier ?? ''} onChange={(e) => set('overtime', { ...form.overtime, multiplier: e.target.value })} /></Field>
                <Field label="Hours in a working day"><input type="number" min="1" max="24" step="any" value={form.overtime?.hoursPerDay ?? 8} onChange={(e) => set('overtime', { ...form.overtime, hoursPerDay: e.target.value })} /></Field>
            </div>
            <RowList title="Deductions and employer contributions" columns={RULE_COLUMNS} rows={form.rules} onChange={(rules) => set('rules', rules)} addLabel="Add rule" />
            <h3>Income tax (TDS) on salary</h3>
            <p className="adm-muted">Take the slabs of the current year from your CA. With no slabs, no tax is cut. Tax is estimated on this month’s regular pay × 12, so declarations and arrears need a manual line on the run.</p>
            <RowList title="Slabs, lowest first" columns={TAX_COLUMNS} rows={form.incomeTax?.slabs || []} onChange={(slabs) => set('incomeTax', { ...form.incomeTax, slabs })} addLabel="Add slab" />
            <div className="adm-grid">
                {TAX_FIELDS.map(([key, title]) => <Field key={key} label={title}><input type="number" min="0" step="any" value={form.incomeTax?.[key] ?? ''} onChange={(e) => set('incomeTax', { ...form.incomeTax, [key]: e.target.value })} /></Field>)}
            </div>
            <label className="crm-check"><input type="checkbox" checked={Boolean(form.incomeTax?.useDeclarations)} onChange={(e) => set('incomeTax', { ...form.incomeTax, useDeclarations: e.target.checked })} /> Take verified tax declarations off yearly pay before working out tax (only if your slabs match the regime your CA uses)</label>
            <h3>End of service</h3>
            <div className="adm-grid">
                {GRATUITY.map(([key, title]) => <Field key={key} label={title}><input type="number" min="0" step="any" value={form.gratuity?.[key] ?? ''} onChange={(e) => set('gratuity', { ...form.gratuity, [key]: e.target.value })} /></Field>)}
            </div>
            {saved && <p className="adm-success" role="status">Rules saved.</p>}
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save rules</button></div>
        </form>
    );
};

const Setup = ({ user }) => {
    const [branch, setBranch] = useState('');
    const { res, error, send } = useSend(`${PAY}/setup?branch=${branch}`);
    const [editing, setEditing] = useState(null);
    const view = res?.data;

    return (
        <>
            <p><Link to="/admin/pay">← Payroll</Link></p>
            <PageTitle title="Salaries and rules" sub="The first line of a salary is basic pay." />
            {isSuperAdmin(user) && (
                <ModuleAccess
                    module="pay" ariaName="Payroll" title="Who can see payroll"
                    help="Salaries are visible only to these roles. Everyone with an employee record sees their own payslips."
                    permissionLabels={{ view: 'View', edit: 'Prepare', approve: 'Approve and set rules' }}
                    scopeLabels={{ branch: 'Their branch', all: 'All branches' }} scopeTitle="Which branches"
                />
            )}
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    <div className="adm-filters">
                        <select aria-label="Branch" value={view.branch} onChange={(e) => { setBranch(e.target.value); setEditing(null); }}>
                            {view.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                        </select>
                    </div>
                    {editing && (
                        <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${PAY}/structures/${editing._id}`, { method: 'PUT', body: { components: editing.components, from: editing.from } })) setEditing(null); }}>
                            <h2>Salary of {editing.name} (per month, {view.currency})</h2>
                            <RowList title="Salary lines" columns={LINE_COLUMNS} rows={editing.components} onChange={(components) => setEditing((x) => ({ ...x, components }))} addLabel="Add line" />
                            <div className="adm-grid">
                                <Field label="Applies from" hint={editing.revisions?.length ? 'Earlier months keep the old salary.' : 'Leave empty to apply to any month.'}>
                                    <input type="month" value={editing.from} onChange={(e) => setEditing((x) => ({ ...x, from: e.target.value }))} />
                                </Field>
                            </div>
                            {editing.revisions?.length > 0 && (
                                <p className="adm-muted">History: {editing.revisions.map((r) => `${r.from === '2000-01' ? 'from the start' : `from ${r.from}`} ${amt(r.total, view.currency)}`).join(', ')}</p>
                            )}
                            <div className="adm-form-actions">
                                <button type="submit" className="adm-btn adm-btn--primary">Save salary</button>
                                <button type="button" className="adm-btn" onClick={() => setEditing(null)}>Cancel</button>
                            </div>
                        </form>
                    )}
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead><tr><th scope="col">Employee</th><th scope="col">Monthly salary</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                            <tbody>
                                {view.employees.map((e) => (
                                    <tr key={e._id}>
                                        <td><span className="adm-strong">{e.name}</span><span className="adm-sub">{e.code}</span></td>
                                        <td>{e.components.length ? amt(e.components.reduce((t, c) => t + (c.type === 'earning' ? c.amount : 0), 0), view.currency) : 'Not set'}</td>
                                        <td className="adm-actions">{can(user, 'pay', 'write') && <button type="button" onClick={() => setEditing({ ...e, from: e.revisions?.length ? thisMonth() : '', components: e.components.length ? e.components : [{ name: 'Basic', type: 'earning', amount: '' }] })}>{e.components.length ? 'Change' : 'Set salary'}</button>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {can(user, 'pay', 'approve') && <Rules key={view.branch} view={view} send={send} />}
                </>
            )}
        </>
    );
};

export default Setup;
