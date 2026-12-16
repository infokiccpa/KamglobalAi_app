import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Upload, Download, FileSpreadsheet, Search } from 'lucide-react';
import { useAdminData } from '../useAdminData';
import { adminRequest, can } from '../session';
import { PageTitle, Spinner, ErrorNote, Badge, Empty, Pager } from '../AdminUi';
import { formatDate, toQuery } from '../format';
import LeadForm from './LeadForm';
import { CRM, useCrmMeta, money, isOverdue } from './shared';
import { readLeadSheet, downloadTemplate, exportLeads, exportErrors } from './sheet';

// `followups` turns the list into the follow-up queue: open leads ordered by due date.
const Leads = ({ user, followups = false }) => {
    const [params, setParams] = useSearchParams();
    const navigate = useNavigate();
    const meta = useCrmMeta();
    const editable = can(user, 'crm', 'write');
    const exportable = can(user, 'crm', 'export');

    const filters = {
        q: params.get('q') || '',
        stage: followups ? '' : params.get('stage') || '',
        status: params.get('status') || '',
        source: params.get('source') || '',
        owner: params.get('owner') || '',
        followup: followups ? params.get('when') || 'any' : '',
    };
    const page = params.get('page') || '';
    const { data, error, loading, reload } = useAdminData(`${CRM}/leads${toQuery({ ...filters, page })}`);

    const [creating, setCreating] = useState(false);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [result, setResult] = useState(null);
    const [picked, setPicked] = useState([]);

    const setFilter = (key, value) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        setParams(next, { replace: true });
    };

    const run = async (task) => {
        setBusy(true);
        setActionError('');
        try {
            await task();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const importFile = (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setResult(null);
        run(async () => {
            const { rows, ignored, hasCompany } = await readLeadSheet(file);
            if (!hasCompany || !rows.length) throw new Error('The file needs a "Company Name" column and at least one row. Download the template to see the format.');
            const skipped = ignored.length ? `\n\nThese columns are not recognised and will be skipped: ${ignored.join(', ')}` : '';
            if (!window.confirm(`Import ${rows.length} rows from ${file.name}?${skipped}`)) return;
            const res = await adminRequest(`${CRM}/leads/import`, { body: { rows } });
            setResult(res.data);
            reload();
        });
    };

    const download = () => run(async () => {
        const res = await adminRequest(`${CRM}/leads/export${toQuery(filters)}`);
        await exportLeads(res.data);
    });

    const create = async (body) => {
        const res = await adminRequest(`${CRM}/leads`, { body });
        navigate(`/admin/crm/leads/${res.data._id}`);
    };

    const select = (key, all, options) => (
        <select aria-label={all} value={params.get(key) || ''} onChange={(e) => setFilter(key, e.target.value)}>
            <option value="">{all}</option>
            {options.map((o) => (typeof o === 'string'
                ? <option key={o} value={o}>{o}</option>
                : <option key={o._id} value={o._id}>{o.name}</option>))}
        </select>
    );

    const leads = data?.data || [];
    // Only rows still on screen are acted on, so a changed filter cannot move hidden leads.
    const chosen = picked.filter((id) => leads.some((l) => l._id === id));
    const assign = (owner) => run(async () => {
        const name = meta.owners.find((o) => o._id === owner)?.name;
        if (!window.confirm(`Assign ${chosen.length} lead(s) to ${name}?`)) return;
        await adminRequest(`${CRM}/leads/assign`, { body: { ids: chosen, owner } });
        setPicked([]);
        reload();
    });

    return (
        <>
            <PageTitle
                title={followups ? 'Follow-ups' : 'Leads'}
                sub={followups ? 'Open leads with a follow-up date, earliest first.' : 'Companies the sales team is working on.'}
                actions={!followups && (editable || exportable) && (
                    <>
                        {editable && <>
                        <button type="button" className="adm-btn" onClick={downloadTemplate}><FileSpreadsheet size={16} aria-hidden="true" /> Template</button>
                        <label className="adm-btn">
                            <Upload size={16} aria-hidden="true" /> Import
                            <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={importFile} disabled={busy} />
                        </label>
                        </>}
                        {exportable && <button type="button" className="adm-btn" onClick={download} disabled={busy}><Download size={16} aria-hidden="true" /> Export</button>}
                        {editable &&                         <button type="button" className="adm-btn adm-btn--primary" onClick={() => setCreating((v) => !v)}><Plus size={16} aria-hidden="true" /> New lead</button>}
                    </>
                )}
            />

            {creating && meta && <LeadForm meta={meta} onSave={create} onCancel={() => setCreating(false)} submitLabel="Create lead" />}

            {result && (
                <div className="adm-card">
                    <p className="adm-success" role="status">
                        Imported {result.imported} of {result.total} rows. {result.duplicates} duplicates and {result.errors.length - result.duplicates} invalid rows were skipped.
                    </p>
                    {result.errors.length > 0 && (
                        <button type="button" className="adm-btn" onClick={() => exportErrors(result.errors)}>Download skipped rows</button>
                    )}
                </div>
            )}

            <div className="adm-filters">
                <form className="adm-search" role="search" onSubmit={(e) => { e.preventDefault(); setFilter('q', new FormData(e.target).get('q').trim()); }}>
                    <Search size={16} aria-hidden="true" />
                    <input key={filters.q} name="q" type="search" defaultValue={filters.q} placeholder="Company, contact, email, phone…" aria-label="Search leads" />
                </form>
                {followups ? (
                    <select aria-label="When" value={params.get('when') || ''} onChange={(e) => setFilter('when', e.target.value)}>
                        <option value="">All follow-ups</option>
                        <option value="overdue">Overdue</option>
                        <option value="upcoming">Upcoming</option>
                    </select>
                ) : meta && select('stage', 'All stages', meta.stages)}
                {meta && select('status', 'All lead statuses', meta.leadStatuses)}
                {meta && select('source', 'All sources', meta.sources)}
                {meta && select('owner', 'All owners', meta.owners)}
            </div>

            <ErrorNote>{error || actionError}</ErrorNote>
            {loading ? <Spinner /> : leads.length === 0 ? (
                <Empty title={followups ? 'No follow-ups found' : 'No leads found'}>
                    {!followups && editable && 'Create a lead or import a spreadsheet to get started.'}
                </Empty>
            ) : (
                <>
                    <p className="adm-muted">{data.total} {data.total === 1 ? 'lead' : 'leads'}</p>
                    {editable && meta && chosen.length > 0 && (
                        <div className="adm-filters">
                            <strong>{chosen.length} selected</strong>
                            <select aria-label="Assign selected leads to" value="" onChange={(e) => assign(e.target.value)} disabled={busy}>
                                <option value="" disabled>Assign to…</option>
                                {meta.owners.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
                            </select>
                        </div>
                    )}
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    {editable && (
                                        <th scope="col">
                                            <input type="checkbox" aria-label="Select all on this page" checked={chosen.length === leads.length} onChange={(e) => setPicked(e.target.checked ? leads.map((l) => l._id) : [])} />
                                        </th>
                                    )}
                                    <th scope="col">Company</th>
                                    <th scope="col">Contact</th>
                                    <th scope="col">Stage</th>
                                    <th scope="col">ACV</th>
                                    <th scope="col">Owner</th>
                                    <th scope="col">Next follow-up</th>
                                </tr>
                            </thead>
                            <tbody>
                                {leads.map((lead) => (
                                    <tr key={lead._id}>
                                        {editable && (
                                            <td>
                                                <input type="checkbox" aria-label={`Select ${lead.companyName}`} checked={chosen.includes(lead._id)} onChange={(e) => setPicked(e.target.checked ? [...chosen, lead._id] : chosen.filter((id) => id !== lead._id))} />
                                            </td>
                                        )}
                                        <td>
                                            <Link className="adm-strong" to={`/admin/crm/leads/${lead._id}`}>{lead.companyName}</Link>
                                            <span className="adm-sub">{lead.leadId} · {lead.source}</span>
                                        </td>
                                        <td>
                                            {lead.contactPerson || '–'}
                                            <span className="adm-sub">{lead.phone || lead.email}</span>
                                        </td>
                                        <td>
                                            <Badge value={lead.stage.toLowerCase().replace(' ', '-')} label={lead.stage} />
                                            <span className="adm-sub">{lead.leadStatus}</span>
                                        </td>
                                        <td>{lead.acv ? money(lead.acv, lead.currency) : '–'}</td>
                                        <td>{lead.owner?.name || '–'}</td>
                                        <td className={isOverdue(lead) ? 'crm-overdue' : undefined}>
                                            {formatDate(lead.nextFollowupAt)}
                                            {lead.nextAction && <span className="adm-sub">{lead.nextAction}</span>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pager page={data.page} pages={data.pages} onChange={(p) => setFilter('page', p > 1 ? String(p) : '')} />
                </>
            )}
        </>
    );
};

export default Leads;
