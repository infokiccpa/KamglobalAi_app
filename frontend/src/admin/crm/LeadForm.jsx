import { useState } from 'react';
import { Loader } from 'lucide-react';
import { ErrorNote, Field } from '../AdminUi';
import { dateInput, followupValue } from './shared';

const TEXT = ['companyName', 'contactPerson', 'designation', 'email', 'phone', 'website', 'linkedin', 'industry',
    'country', 'region', 'opportunity', 'notes', 'nextAction', 'lostReason'];

const toForm = (lead, meta) => ({
    ...Object.fromEntries(TEXT.map((k) => [k, lead?.[k] || ''])),
    source: lead?.source || 'Others',
    stage: lead?.stage || meta.stages[0],
    leadStatus: lead?.leadStatus || meta.leadStatuses[0],
    currentStatus: lead?.currentStatus || meta.currentStatuses[0],
    services: (lead?.services || []).join(', '),
    contractValue: lead?.contractValue || '',
    currency: lead?.currency || meta.currencies[0],
    durationMonths: lead?.durationMonths || 12,
    orderBook: lead?.orderBook || '',
    owner: lead?.owner?._id || lead?.owner || '',
    nextFollowupAt: dateInput(lead?.nextFollowupAt),
});

const Select = ({ label: text, value, onChange, options, empty }) => (
    <Field label={text}>
        <select value={value} onChange={onChange}>
            {empty && <option value="">{empty}</option>}
            {options.map((o) => (typeof o === 'string'
                ? <option key={o} value={o}>{o}</option>
                : <option key={o._id} value={o._id}>{o.name}</option>))}
        </select>
    </Field>
);

// Used for both new and existing leads. On save only changed fields are sent, so that
// changing one status lets the server update the related ones.
const LeadForm = ({ lead, meta, onSave, onCancel, submitLabel = 'Save lead', readOnly = false }) => {
    const [initial] = useState(() => toForm(lead, meta));
    const [form, setForm] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        const body = {};
        Object.entries(form).forEach(([key, value]) => {
            if (!lead || value !== initial[key]) body[key] = key === 'nextFollowupAt' ? followupValue(value) : value;
        });
        // An untouched stage or status on a new lead is left to the server, so it cannot override the changed one.
        if (!lead) ['stage', 'leadStatus', 'currentStatus'].forEach((k) => { if (form[k] === initial[k]) delete body[k]; });
        setBusy(true);
        setError('');
        try {
            await onSave(body);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const input = (key, text, props) => (
        <Field label={text}><input value={form[key]} onChange={set(key)} {...props} /></Field>
    );

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{lead ? 'Lead details' : 'New lead'}</h2>
            <div className="adm-grid">
                {input('companyName', 'Company name *', { required: true, maxLength: 200 })}
                {input('contactPerson', 'Contact name')}
                {input('designation', 'Contact title')}
                {input('email', 'Email', { type: 'email' })}
                {input('phone', 'Mobile / direct number', { type: 'tel' })}
                {input('website', 'Website')}
                {input('linkedin', 'LinkedIn profile')}
                {input('industry', 'Industry')}
                {input('country', 'Country')}
                {input('region', 'Region')}
                <Select label="Lead source" value={form.source} onChange={set('source')} options={meta.sources} />
                <Select label="Owner" value={form.owner} onChange={set('owner')} options={meta.owners} empty={lead ? (meta.seesAll ? 'No owner' : undefined) : 'Me'} />
                <Select label="Pipeline stage" value={form.stage} onChange={set('stage')} options={meta.stages} />
                <Select label="Lead status" value={form.leadStatus} onChange={set('leadStatus')} options={meta.leadStatuses} />
                <Select label="Current status" value={form.currentStatus} onChange={set('currentStatus')} options={meta.currentStatuses} />
                <Field label="Services" hint={`Separate with commas. e.g. ${meta.services.slice(0, 2).join(', ')}`}>
                    <input value={form.services} onChange={set('services')} />
                </Field>
                {input('contractValue', 'Contract value (TCV)', { type: 'number', min: 0, step: 'any' })}
                <Select label="Currency" value={form.currency} onChange={set('currency')} options={meta.currencies} />
                {input('durationMonths', 'Contract length (months)', { type: 'number', min: 1, max: 600 })}
                {input('orderBook', 'Order book (OB)', { type: 'number', min: 0, step: 'any' })}
                {input('nextFollowupAt', 'Next follow-up', { type: 'date' })}
                {input('nextAction', 'Next action')}
                {form.stage === 'Lost' && input('lostReason', 'Why was it lost?')}
                <Field label="Opportunity" full><input value={form.opportunity} onChange={set('opportunity')} maxLength={500} /></Field>
                <Field label="Remarks" full><textarea rows={3} value={form.notes} onChange={set('notes')} maxLength={5000} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {!readOnly && <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
                    {busy && <Loader size={16} className="adm-spin" aria-hidden="true" />} {submitLabel}
                </button>
                {onCancel && <button type="button" className="adm-btn" onClick={onCancel}>Cancel</button>}
            </div>}
        </form>
    );
};

export default LeadForm;
