import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote } from '../AdminUi';
import { toQuery } from '../format';
import { CRM, useCrmMeta, money, moneyMap } from './shared';

const Pipeline = ({ user }) => {
    const [params, setParams] = useSearchParams();
    const meta = useCrmMeta();
    const owner = params.get('owner') || '';
    const { data, error, stale, reload } = useAdminData(`${CRM}/pipeline${toQuery({ owner })}`);
    const [actionError, setActionError] = useState('');
    const editable = can(user, 'crm', 'write');
    const leads = (data || stale)?.data;

    const move = async (lead, stage) => {
        setActionError('');
        try {
            await adminRequest(`${CRM}/leads/${lead._id}`, { method: 'PATCH', body: { stage } });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    const total = (items) => items.reduce((out, l) => {
        if (l.acv) out[l.currency] = (out[l.currency] || 0) + l.acv;
        return out;
    }, {});

    return (
        <>
            <PageTitle title="Pipeline" sub={editable ? 'Drag a card, or use its menu, to move a lead to another stage.' : 'Open and closed leads by stage.'} />
            {meta && (
                <div className="adm-filters">
                    <select aria-label="Owner" value={owner} onChange={(e) => setParams(e.target.value ? { owner: e.target.value } : {}, { replace: true })}>
                        <option value="">All owners</option>
                        {meta.owners.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
                    </select>
                </div>
            )}
            <ErrorNote>{error || actionError}</ErrorNote>
            {!meta || !leads ? <Spinner /> : (
                <div className="crm-board">
                    {meta.stages.map((stage) => {
                        const items = leads.filter((l) => l.stage === stage);
                        return (
                            <section
                                key={stage}
                                className="crm-col"
                                aria-label={stage}
                                onDragOver={editable ? (e) => e.preventDefault() : undefined}
                                onDrop={editable ? (e) => {
                                    e.preventDefault();
                                    const lead = leads.find((l) => l._id === e.dataTransfer.getData('text/plain'));
                                    if (lead && lead.stage !== stage) move(lead, stage);
                                } : undefined}
                            >
                                <h2>{stage} <span>{items.length}</span></h2>
                                <p>{moneyMap(total(items))}</p>
                                {items.map((lead) => (
                                    <article
                                        key={lead._id}
                                        className="crm-card"
                                        draggable={editable}
                                        onDragStart={(e) => e.dataTransfer.setData('text/plain', lead._id)}
                                    >
                                        <Link to={`/admin/crm/leads/${lead._id}`}>{lead.companyName}</Link>
                                        <small>{lead.contactPerson || lead.leadId}</small>
                                        <small>{lead.acv ? money(lead.acv, lead.currency) : 'No value'} · {lead.owner?.name || 'No owner'}</small>
                                        {editable && (
                                            <select aria-label={`Stage for ${lead.companyName}`} value={lead.stage} onChange={(e) => move(lead, e.target.value)}>
                                                {meta.stages.map((s) => <option key={s}>{s}</option>)}
                                            </select>
                                        )}
                                    </article>
                                ))}
                            </section>
                        );
                    })}
                </div>
            )}
        </>
    );
};

export default Pipeline;
