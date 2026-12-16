import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { FIN, useFinMeta } from './shared';
import EmailBox from '../core/EmailBox';
import ImportBox from '../ImportBox';

const BLANK = { name: '', email: '', phone: '', address: '', city: '', pincode: '', state: '', country: '', taxId: '' };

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
                {input('city', 'City', { maxLength: 60 })}
                {input('pincode', 'PIN / postal code', { maxLength: 10 })}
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

const PartyImports = ({ onDone }) => {
    const branches = useFinMeta()?.branches || [];
    const [chosen, setChosen] = useState('');
    const branch = chosen || branches[0]?._id || '';
    return (
        <>
            <ImportBox
                title="Import customers and vendors" hint="Kind is customer or vendor. Names already here are left out."
                columns={['kind', 'name', 'email', 'phone', 'address', 'city', 'state', 'country', 'taxid', 'pincode']}
                sample={['customer', 'Example Traders', 'accounts@example.com', '', '12 Market Road', 'Bengaluru', 'Karnataka', 'IN', '', '560001']}
                path={`${FIN}/parties/import`} onDone={onDone}
            />
            <div className="adm-filters">
                <select aria-label="Branch the old invoices belong to" value={branch} onChange={(e) => setChosen(e.target.value)}>
                    {branches.map((b) => <option key={b._id} value={b._id}>Old invoices of {b.name}</option>)}
                </select>
            </div>
            <ImportBox
                key={branch} title="Import unpaid invoices from before" hint="Only what is still to be paid. These can be chased and paid here, and stay out of sales figures and tax registers."
                columns={['customer', 'number', 'date', 'duedate', 'currency', 'amount']}
                sample={['Example Traders', 'OLD/101', '2025-03-10', '2025-04-09', '', '15000']}
                path={`${FIN}/opening-invoices`} extra={{ branch }} disabled={!branch} onDone={onDone}
            />
        </>
    );
};

const Parties = ({ user }) => {
    const [kind, setKind] = useState('customer');
    const [editing, setEditing] = useState(null);
    const [writing, setWriting] = useState(null);
    const { data, error, loading, reload } = useAdminData(`${FIN}/parties?kind=${kind}`);
    const parties = data?.data || [];
    const edit = can(user, 'fin', 'write');

    return (
        <>
            <PageTitle title="Customers & vendors" sub="Who you bill, and who bills you." />
            <div className="adm-filters">
                <select aria-label="Show" value={kind} onChange={(e) => { setKind(e.target.value); setEditing(null); setWriting(null); }}>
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
                                    <td className="adm-actions">
                                        {edit && <button type="button" onClick={() => setEditing(p)}>Edit</button>}
                                        {edit && p.email && <button type="button" onClick={() => setWriting(p)}>Email</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {writing && (
                <section className="adm-card">
                    <h2>Email {writing.name}</h2>
                    <EmailBox plain key={writing._id} type="party" id={writing._id} />
                    <button type="button" className="adm-btn" onClick={() => setWriting(null)}>Close</button>
                </section>
            )}
            {edit && <PartyImports onDone={reload} />}
            {edit && (editing
                ? <PartyForm key={editing._id} kind={kind} party={editing} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />
                : <PartyForm key={kind} kind={kind} onDone={reload} />)}
        </>
    );
};

export default Parties;
