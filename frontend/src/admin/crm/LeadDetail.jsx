import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Trash2 } from 'lucide-react';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Badge, Field } from '../AdminUi';
import { formatDate } from '../format';
import LeadForm from './LeadForm';
import LeadContacts from './LeadContacts';
import EmailBox from '../core/EmailBox';
import { LeadContracts } from './Contracts';
import { CRM, useCrmMeta, money, label, webLink, followupValue } from './shared';

const BLANK_NOTE = { type: 'note', text: '', nextFollowupAt: '', nextAction: '' };

const LeadDetail = ({ user }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const meta = useCrmMeta();
    const { data, error, stale, reload } = useAdminData(`${CRM}/leads/${id}`);
    const [note, setNote] = useState(BLANK_NOTE);
    const [deal, setDeal] = useState({ service: '', contractValue: '', durationMonths: '', billingModel: 'recurring' });
    const [actionError, setActionError] = useState('');
    const [saved, setSaved] = useState(0);
    const editable = can(user, 'crm', 'write');
    const canDelete = can(user, 'crm', 'delete');

    // While reloading after a save, keep showing the current lead instead of a spinner.
    const current = data || (stale?.data?.lead?._id === id ? stale : null);
    if (error) return <ErrorNote>{error}</ErrorNote>;
    if (!current || !meta) return <Spinner />;
    const { lead, activities, deals } = current.data;

    const run = async (task) => {
        setActionError('');
        try {
            await task();
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    const save = async (body) => {
        await adminRequest(`${CRM}/leads/${id}`, { method: 'PATCH', body });
        setSaved((n) => n + 1);
        reload();
    };

    const addNote = (e) => {
        e.preventDefault();
        run(async () => {
            await adminRequest(`${CRM}/leads/${id}/activities`, { body: { ...note, nextFollowupAt: followupValue(note.nextFollowupAt), nextAction: note.nextAction || undefined } });
            setNote(BLANK_NOTE);
            setSaved((n) => n + 1);
        });
    };

    const addDeal = (e) => {
        e.preventDefault();
        run(async () => {
            await adminRequest(`${CRM}/leads/${id}/deals`, { body: deal });
            setDeal({ service: '', contractValue: '', durationMonths: '', billingModel: 'recurring' });
            setSaved((n) => n + 1);
        });
    };

    const remove = async () => {
        if (!window.confirm(`Delete the lead for ${lead.companyName}?`)) return;
        try {
            await adminRequest(`${CRM}/leads/${id}`, { method: 'DELETE' });
            navigate('/admin/crm/leads');
        } catch (err) {
            setActionError(err.message);
        }
    };

    const links = [['Website', lead.website], ['LinkedIn', lead.linkedin]].filter(([, url]) => webLink(url));

    return (
        <>
            <p className="adm-back"><Link to="/admin/crm/leads"><ArrowLeft size={16} aria-hidden="true" /> All leads</Link></p>
            <PageTitle
                title={lead.companyName}
                sub={`${lead.leadId} · ${lead.stage} · ACV ${lead.acv ? money(lead.acv, lead.currency) : 'not set'}`}
                actions={(
                    <>
                        {links.map(([text, url]) => (
                            <a key={text} className="adm-btn" href={webLink(url)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> {text}</a>
                        ))}
                        {canDelete && <button type="button" className="adm-btn adm-danger" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete</button>}
                    </>
                )}
            />
            <ErrorNote>{actionError}</ErrorNote>

            <div className="adm-split">
                <div>
                    {/* The key resets the form to the saved values after each change. */}
                    <fieldset className="crm-plain" disabled={!editable}>
                        <LeadForm key={`${saved}-${lead.updatedAt}`} lead={lead} meta={meta} onSave={save} submitLabel="Save changes" readOnly={!editable} />
                    </fieldset>
                    <LeadContacts contacts={lead.contacts} editable={editable} onSave={async (contacts) => { await adminRequest(`${CRM}/leads/${id}`, { method: 'PATCH', body: { contacts } }); reload(); }} />
                    <LeadContracts lead={lead} editable={editable} />
                </div>

                <div>
                    {editable && <EmailBox key={id} type="lead" id={id} onSent={reload} />}
                    <section className="adm-card">
                        <h2>Activity</h2>
                        {editable && (
                            <form className="adm-note-form crm-stack" onSubmit={addNote}>
                                <select aria-label="Activity type" value={note.type} onChange={(e) => setNote({ ...note, type: e.target.value })}>
                                    {meta.activityTypes.map((t) => <option key={t} value={t}>{label(t)}</option>)}
                                </select>
                                <textarea aria-label="What happened" rows={3} required placeholder="What happened?" value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
                                <Field label="Next follow-up"><input type="date" value={note.nextFollowupAt} onChange={(e) => setNote({ ...note, nextFollowupAt: e.target.value })} /></Field>
                                <Field label="Next action"><input value={note.nextAction} onChange={(e) => setNote({ ...note, nextAction: e.target.value })} /></Field>
                                <button type="submit" className="adm-btn adm-btn--primary">Add activity</button>
                            </form>
                        )}
                        <ul className="adm-notes">
                            {activities.map((a) => (
                                <li key={a._id}>
                                    <p>{a.text}</p>
                                    <small>{label(a.type)} · {a.byName} · {formatDate(a.createdAt, true)}</small>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="adm-card">
                        <h2>Deals</h2>
                        {deals.length === 0 && <p className="adm-muted">No deals yet.</p>}
                        <ul className="adm-notes">
                            {deals.map((d) => (
                                <li key={d._id}>
                                    <p><strong>{d.dealId}</strong> · {d.service || 'Service not set'} <Badge value={d.status} label={label(d.status)} /></p>
                                    <small>{money(d.contractValue, d.currency)} over {d.durationMonths} months · ACV {money(d.acv, d.currency)}</small>
                                </li>
                            ))}
                        </ul>
                        {editable && (
                            <details>
                                <summary>Add a deal (marks the lead as Won)</summary>
                                <form className="adm-note-form crm-stack" onSubmit={addDeal}>
                                    <Field label="Service">
                                        <input list="crm-services" value={deal.service} placeholder={lead.services[0] || ''} onChange={(e) => setDeal({ ...deal, service: e.target.value })} />
                                        <datalist id="crm-services">{meta.services.map((s) => <option key={s} value={s} />)}</datalist>
                                    </Field>
                                    <Field label={`Contract value (${lead.currency})`}>
                                        <input type="number" min="0" step="any" value={deal.contractValue} placeholder={lead.contractValue || ''} onChange={(e) => setDeal({ ...deal, contractValue: e.target.value })} />
                                    </Field>
                                    <Field label="Months">
                                        <input type="number" min="1" max="600" value={deal.durationMonths} placeholder={lead.durationMonths} onChange={(e) => setDeal({ ...deal, durationMonths: e.target.value })} />
                                    </Field>
                                    <Field label="Billing">
                                        <select value={deal.billingModel} onChange={(e) => setDeal({ ...deal, billingModel: e.target.value })}>
                                            {meta.billingModels.map((m) => <option key={m} value={m}>{label(m)}</option>)}
                                        </select>
                                    </Field>
                                    <button type="submit" className="adm-btn adm-btn--primary">Create deal</button>
                                </form>
                            </details>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
};

export default LeadDetail;
