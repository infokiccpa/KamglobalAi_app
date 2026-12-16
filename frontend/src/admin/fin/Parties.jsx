import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { FIN } from './shared';

const BLANK = { name: '', email: '', phone: '', address: '', state: '', country: '', taxId: '' };

const PartyForm = ({ kind, party, onDone, onCancel }) => {
    const [form, setForm] = useState(() => ({ ...BLANK, ...party }));
    const [error, setError] = useState('');
    const input = (key, title, props) => (
        <Field label={title}><input value={form[key] || ''} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...props} /></Field>
    );

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            await adminRequest(`${FIN}/parties${party ? `/${party._id}` : ''}`, { method: party ? 'PATCH' : 'POST', body: { ...form, kind } });
            if (!party) setForm(BLANK);
            onDone();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>{party ? `Edit ${party.name}` : `Add a ${kind}`}</h2>
            <div className="adm-grid">
                {input('name', 'Name *', { required: true, maxLength: 200 })}
                {input('taxId', 'GSTIN / tax ID', { maxLength: 30 })}
                {input('email', 'Email', { type: 'email' })}
                {input('phone', 'Phone', { type: 'tel' })}
                {input('state', 'State', { maxLength: 60 })}
                {input('country', 'Country code', { maxLength: 2, placeholder: 'IN, KW, US' })}
                <Field label="Address" full><textarea rows={2} maxLength={600} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions">
                <button type="submit" className="adm-btn adm-btn--primary">{party ? 'Save' : `Add ${kind}`}</button>
                {onCancel && <button type="button" className="adm-btn" onClick={onCancel}>Cancel</button>}
            </div>
        </form>
    );
};

const WonLeads = ({ onAdded }) => {
    const { data, reload } = useAdminData(`${FIN}/won-leads`);
    const [error, setError] = useState('');
    const leads = data?.data || [];
    if (!leads.length) return null;

    const add = async (id) => {
        setError('');
        try {
            await adminRequest(`${FIN}/parties/from-lead/${id}`, { method: 'POST' });
            reload();
            onAdded();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="adm-filters">
            <select aria-label="Add a won CRM deal as customer" value="" onChange={(e) => add(e.target.value)}>
                <option value="" disabled>Add from a won CRM lead…</option>
                {leads.map((l) => <option key={l._id} value={l._id}>{l.companyName}</option>)}
            </select>
            <ErrorNote>{error}</ErrorNote>
        </div>
    );
};

const Parties = ({ user }) => {
    const [kind, setKind] = useState('customer');
    const [editing, setEditing] = useState(null);
    const { data, error, loading, reload } = useAdminData(`${FIN}/parties?kind=${kind}`);
    const parties = data?.data || [];
    const edit = can(user, 'fin', 'write');

    return (
        <>
            <PageTitle title="Customers & vendors" sub="Who you bill, and who bills you." />
            <div className="adm-filters">
                <select aria-label="Show" value={kind} onChange={(e) => { setKind(e.target.value); setEditing(null); }}>
                    <option value="customer">Customers</option>
                    <option value="vendor">Vendors</option>
                </select>
            </div>
            {edit && kind === 'customer' && <WonLeads onAdded={reload} />}
            <ErrorNote>{error}</ErrorNote>
            {loading ? <Spinner /> : !parties.length ? <Empty title={`No ${kind}s yet`} /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Name</th><th scope="col">Contact</th><th scope="col">Place</th><th scope="col">GSTIN / tax ID</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {parties.map((p) => (
                                <tr key={p._id}>
                                    <td className="adm-strong">{p.name}</td>
                                    <td>{p.email || '–'}<span className="adm-sub">{p.phone}</span></td>
                                    <td>{[p.state, p.country].filter(Boolean).join(', ') || '–'}</td>
                                    <td>{p.taxId || '–'}</td>
                                    <td className="adm-actions">{edit && <button type="button" onClick={() => setEditing(p)}>Edit</button>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {edit && (editing
                ? <PartyForm key={editing._id} kind={kind} party={editing} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />
                : <PartyForm key={kind} kind={kind} onDone={reload} />)}
        </>
    );
};

export default Parties;
