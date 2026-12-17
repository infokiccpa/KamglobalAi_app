import { useState } from 'react';
import { Link } from '../router';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Field, Badge, Empty } from '../AdminUi';
import { showDay } from '../hr/shared';
import { CRM, money, dateInput } from './shared';

const BLANK = { title: '', startDate: '', endDate: '', value: '', noticeDays: 30 };
const daysLeft = (c) => Math.ceil((Date.parse(c.endDate) - Date.parse(dateInput(new Date()))) / 86400000);

const State = ({ c }) => {
    if (c.status === 'ended') return <Badge value="closed" label="Ended" />;
    const left = daysLeft(c);
    if (left < 0) return <Badge value="closed" label="Past end date" />;
    return <Badge value={left <= c.noticeDays ? 'draft' : 'active'} label={left <= c.noticeDays ? `${left} day(s) left` : 'Active'} />;
};

const Table = ({ contracts, editable, onEnd, showCompany }) => (
    <div className="adm-table-wrap">
        <table className="adm-table">
            <thead><tr>{showCompany && <th scope="col">Company</th>}<th scope="col">Contract</th><th scope="col">Value</th><th scope="col">Invoiced</th><th scope="col">Ends</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
                {contracts.map((c) => (
                    <tr key={c._id}>
                        {showCompany && <td><Link className="adm-strong" to={`/admin/crm/leads/${c.lead}`}>{c.company}</Link></td>}
                        <td>{c.title}</td>
                        <td>{c.value ? money(c.value, c.currency) : '–'}</td>
                        <td>{c.invoiced ? money(c.invoiced, c.currency) : '–'}</td>
                        <td>{showDay(c.endDate)}</td>
                        <td><State c={c} /></td>
                        <td className="adm-actions">{editable && c.status === 'active' && <button type="button" onClick={() => onEnd(c)}>Mark ended</button>}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const useContracts = (query) => {
    const { data, error, stale, reload } = useAdminData(`${CRM}/contracts${query}`);
    const [actionError, setActionError] = useState('');
    const send = async (path, options) => {
        setActionError('');
        try {
            await adminRequest(`${CRM}${path}`, options);
            reload();
            return true;
        } catch (err) {
            setActionError(err.message);
            return false;
        }
    };
    const end = (c) => window.confirm(`Mark “${c.title}” as ended?`) && send(`/contracts/${c._id}`, { method: 'PATCH', body: { status: 'ended' } });
    return { contracts: (data || stale)?.data, error: error || actionError, send, end };
};

// On a lead.
export const LeadContracts = ({ lead, editable }) => {
    const { contracts, error, send, end } = useContracts(`?lead=${lead._id}`);
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const add = async (e) => {
        e.preventDefault();
        if (await send(`/leads/${lead._id}/contracts`, { body: form })) setForm(BLANK);
    };

    return (
        <section className="adm-card">
            <h2>Contracts</h2>
            {contracts?.length === 0 && <p className="adm-muted">No contracts yet.</p>}
            {contracts?.length > 0 && <Table contracts={contracts} editable={editable} onEnd={end} />}
            {editable && (
                <details>
                    <summary>Add a contract</summary>
                    <form className="adm-note-form crm-stack" onSubmit={add}>
                        <Field label="Contract name *"><input required maxLength={200} value={form.title} onChange={set('title')} /></Field>
                        <Field label="Starts *"><input type="date" required value={form.startDate} onChange={set('startDate')} /></Field>
                        <Field label="Ends *"><input type="date" required value={form.endDate} onChange={set('endDate')} /></Field>
                        <Field label={`Value (${lead.currency})`}><input type="number" min="0" step="any" value={form.value} onChange={set('value')} /></Field>
                        <Field label="Remind me this many days before the end"><input type="number" min="0" max="365" value={form.noticeDays} onChange={set('noticeDays')} /></Field>
                        <button type="submit" className="adm-btn">Save contract</button>
                    </form>
                </details>
            )}
            <ErrorNote>{error}</ErrorNote>
        </section>
    );
};

const Contracts = ({ user }) => {
    const { contracts, error, end } = useContracts('');
    return (
        <>
            <PageTitle title="Contracts" sub="Add a contract from the company’s lead page." />
            <ErrorNote>{error}</ErrorNote>
            {!contracts ? !error && <Spinner /> : contracts.length === 0 ? <Empty title="No contracts yet" /> : <Table contracts={contracts} editable={can(user, 'crm', 'write')} onEnd={end} showCompany />}
        </>
    );
};

export default Contracts;
