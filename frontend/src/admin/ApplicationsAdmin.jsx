import { useEffect, useState } from 'react';
import { Link, useSearchParams } from './router';
import { Download, Search, Kanban, Plus } from 'lucide-react';
import AddCandidate from './recruit/AddCandidate';
import BulkBar from './recruit/BulkBar';
import BulkAnalyze from './recruit/BulkAnalyze';
import { ScoreBadge } from './recruit/AnalysisCard';
import { useAdminData } from './useAdminData';
import { canEdit, downloadFile } from './session';
import { PageTitle, Spinner, ErrorNote, Badge, Empty, Pager } from './AdminUi';
import { APP_STATUSES, APP_SOURCES, sourceLabel, appStatusLabel, boardLabel, formatDate, toQuery } from './format';

const ApplicationsAdmin = ({ user }) => {
    const [params, setParams] = useSearchParams();
    const filters = {
        status: params.get('status') || '',
        board: params.get('board') || '',
        job: params.get('job') || '',
        q: params.get('q') || '',
        source: params.get('source') || '',
        tag: params.get('tag') || '',
        pool: params.get('pool') || '',
        sort: params.get('sort') || '',
        minScore: params.get('minScore') || '',
        analyzed: params.get('analyzed') || '',
        page: params.get('page') || '',
    };
    const [term, setTerm] = useState(filters.q);
    const [adding, setAdding] = useState(false);
    const [picked, setPicked] = useState([]);
    const { data, error, loading, reload } = useAdminData(`/api/admin/applications${toQuery(filters)}`);
    const jobs = useAdminData('/api/admin/jobs');
    const [exportError, setExportError] = useState('');

    const setFilter = (key, value) => {
        setPicked([]);
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        setParams(next, { replace: true });
    };

    useEffect(() => {
        const t = setTimeout(() => {
            if (term !== filters.q) setFilter('q', term.trim());
        }, 350);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [term]);

    const exportCsv = async () => {
        setExportError('');
        try {
            const { page: _page, ...rest } = filters;
            await downloadFile(`/api/admin/applications/export${toQuery(rest)}`, 'applications.csv');
        } catch (err) {
            setExportError(err.message);
        }
    };

    const items = data?.data || [];

    return (
        <>
            <PageTitle
                title="Applications"
                sub="Everyone who applied or was added, with their details and résumé."
                actions={(
                    <>
                        <Link className="adm-btn" to="/admin/applications/board"><Kanban size={16} aria-hidden="true" /> Board</Link>
                        {canEdit(user) && (
                            <>
                                <button type="button" className="adm-btn" onClick={exportCsv}><Download size={16} aria-hidden="true" /> Export CSV</button>
                                <button type="button" className="adm-btn adm-btn--primary" onClick={() => setAdding((v) => !v)}><Plus size={16} aria-hidden="true" /> Add candidate</button>
                            </>
                        )}
                    </>
                )}
            />
            {adding && <AddCandidate jobs={jobs.data?.data || []} onDone={reload} onClose={() => setAdding(false)} />}
            <div className="adm-filters">
                <label className="adm-search">
                    <Search size={16} aria-hidden="true" />
                    <span className="sr-only">Search applications</span>
                    <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name, email, phone, role, skill, tag or ID" />
                </label>
                <select aria-label="Status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
                    <option value="">All statuses</option>
                    {APP_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <select aria-label="Source" value={filters.source} onChange={(e) => setFilter('source', e.target.value)}>
                    <option value="">All sources</option>
                    {APP_SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <input aria-label="Tag" placeholder="Tag" defaultValue={filters.tag} onKeyDown={(e) => { if (e.key === 'Enter') setFilter('tag', e.target.value.trim()); }} onBlur={(e) => setFilter('tag', e.target.value.trim())} />
                <label className="crm-check"><input type="checkbox" checked={filters.pool === '1'} onChange={(e) => setFilter('pool', e.target.checked ? '1' : '')} /> Talent pool</label>
                <select aria-label="Board" value={filters.board} onChange={(e) => setFilter('board', e.target.value)}>
                    <option value="">All boards</option>
                    <option value="hr">HR & Workforce</option>
                    <option value="careers">Careers</option>
                </select>
                <select aria-label="Job" value={filters.job} onChange={(e) => setFilter('job', e.target.value)}>
                    <option value="">All jobs and general applications</option>
                    {(jobs.data?.data || []).map((j) => <option key={j._id} value={j._id}>{j.title} ({j.location})</option>)}
                </select>
                <select aria-label="Sort" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)}>
                    <option value="">Newest first</option>
                    <option value="score">Highest AI score first</option>
                </select>
                <select aria-label="Minimum AI score" value={filters.minScore} onChange={(e) => setFilter('minScore', e.target.value)}>
                    <option value="">Any AI score</option>
                    {[40, 50, 60, 70, 80].map((n) => <option key={n} value={n}>AI score {n}+</option>)}
                </select>
                <select aria-label="AI analysis" value={filters.analyzed} onChange={(e) => setFilter('analyzed', e.target.value)}>
                    <option value="">Analyzed or not</option>
                    <option value="yes">Analyzed</option>
                    <option value="no">Not analyzed</option>
                </select>
            </div>
            {canEdit(user) && filters.job && <BulkAnalyze jobId={filters.job} onDone={reload} />}
            <ErrorNote>{error || exportError}</ErrorNote>
            {loading ? <Spinner /> : items.length === 0 ? (
                <Empty title="No applications found">
                    {Object.values(filters).some(Boolean) ? 'Try clearing the filters.' : 'Applications appear here as soon as candidates apply on the website.'}
                </Empty>
            ) : (
                <>
                    <p className="adm-muted">{data.total} {data.total === 1 ? 'application' : 'applications'}</p>
                    {canEdit(user) && picked.length > 0 && <BulkBar ids={picked} onDone={() => { setPicked([]); reload(); }} />}
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    {canEdit(user) && (
                                        <th scope="col">
                                            <input type="checkbox" aria-label="Select all on this page" checked={items.every((a) => picked.includes(a._id))} onChange={(e) => setPicked(e.target.checked ? items.map((a) => a._id) : [])} />
                                        </th>
                                    )}
                                    <th scope="col">Candidate</th>
                                    <th scope="col">Role</th>
                                    {filters.sort === 'score' && <th scope="col">Rank</th>}
                                    <th scope="col">Experience</th>
                                    <th scope="col">AI score</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Applied</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((a, i) => (
                                    <tr key={a._id}>
                                        {canEdit(user) && (
                                            <td>
                                                <input type="checkbox" aria-label={`Select ${a.firstName} ${a.lastName}`} checked={picked.includes(a._id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, a._id] : p.filter((x) => x !== a._id)))} />
                                            </td>
                                        )}
                                        <td>
                                            <Link to={`/admin/applications/${a._id}`} className="adm-strong">{[a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')}</Link>
                                            <span className="adm-sub">{a.applicationRef ? `${a.applicationRef} · ` : ''}{a.email || a.phone}</span>
                                            {(a.rating > 0 || a.tags?.length > 0) && <span className="adm-sub">{[a.rating > 0 && '★'.repeat(a.rating), ...(a.tags || [])].filter(Boolean).join(' · ')}</span>}
                                        </td>
                                        <td>
                                            {a.position}
                                            <span className="adm-sub">{boardLabel(a.board)}{a.location ? ` · ${a.location}` : ''}</span>
                                        </td>
                                        {filters.sort === 'score' && <td>{a.analysis?.status === 'ok' ? (data.rankFrom || 0) + i + 1 : '—'}</td>}
                                        <td>{a.experience}</td>
                                        <td><ScoreBadge analysis={a.analysis} /></td>
                                        <td><Badge value={a.status} label={appStatusLabel(a.status)} /></td>
                                        <td>{formatDate(a.appliedAt)}<span className="adm-sub">{sourceLabel(a.source)}</span></td>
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

export default ApplicationsAdmin;
