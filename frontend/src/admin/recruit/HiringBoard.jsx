import { useState } from 'react';
import { Link, useSearchParams } from '../router';
import { useAdminData } from '../useAdminData';
import { adminRequest, canEdit } from '../session';
import { PageTitle, Spinner, ErrorNote } from '../AdminUi';
import { APP_STATUSES, APP_SOURCES, sourceLabel, toQuery } from '../format';

const STAGES = APP_STATUSES.filter((s) => s.value !== 'rejected');
const daysSince = (at) => Math.max(0, Math.floor((Date.now() - new Date(at).getTime()) / 86400000));

const HiringBoard = ({ user }) => {
    const [params, setParams] = useSearchParams();
    const job = params.get('job') || '';
    const source = params.get('source') || '';
    const { data, error, stale, reload } = useAdminData(`/api/admin/applications/board${toQuery({ job, source })}`);
    const jobs = useAdminData('/api/admin/jobs').data?.data || [];
    const [actionError, setActionError] = useState('');
    const editable = canEdit(user);
    const people = (data || stale)?.data;
    const filter = (key, value) => setParams({ ...(job && { job }), ...(source && { source }), [key]: value }, { replace: true });

    const move = async (person, status) => {
        setActionError('');
        try {
            await adminRequest(`/api/admin/applications/${person._id}`, { method: 'PATCH', body: { status } });
            reload();
        } catch (err) {
            setActionError(err.message);
        }
    };

    return (
        <>
            <PageTitle title="Hiring board" sub={editable ? 'Drag a card, or use its menu, to move a candidate. Rejected candidates are in the list.' : 'Candidates by stage.'} />
            <div className="adm-filters">
                <select aria-label="Job" value={job} onChange={(e) => filter('job', e.target.value)}>
                    <option value="">All jobs</option>
                    {jobs.map((j) => <option key={j._id} value={j._id}>{j.title} ({j.location})</option>)}
                </select>
                <select aria-label="Source" value={source} onChange={(e) => filter('source', e.target.value)}>
                    <option value="">All sources</option>
                    {APP_SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <Link to="/admin/applications">List view</Link>
            </div>
            <ErrorNote>{error || actionError}</ErrorNote>
            {!people ? <Spinner /> : (
                <div className="crm-board">
                    {STAGES.map(({ value, label }) => {
                        const items = people.filter((p) => p.status === value);
                        return (
                            <section
                                key={value} className="crm-col" aria-label={label}
                                onDragOver={editable ? (e) => e.preventDefault() : undefined}
                                onDrop={editable ? (e) => {
                                    e.preventDefault();
                                    const person = people.find((p) => p._id === e.dataTransfer.getData('text/plain'));
                                    if (person && person.status !== value) move(person, value);
                                } : undefined}
                            >
                                <h2>{label} <span>{items.length}</span></h2>
                                {items.map((p) => (
                                    <article key={p._id} className="crm-card" draggable={editable} onDragStart={(e) => e.dataTransfer.setData('text/plain', p._id)}>
                                        <Link to={`/admin/applications/${p._id}`}>{p.firstName} {p.lastName}</Link>
                                        <small>{p.position}</small>
                                        <small>{[p.rating > 0 && '★'.repeat(p.rating), p.analysis?.status === 'ok' && `AI ${p.analysis.score}`, p.experience, sourceLabel(p.source), `${daysSince(p.since)}d here`].filter(Boolean).join(' · ')}</small>
                                        {editable && (
                                            <select aria-label={`Stage for ${p.firstName} ${p.lastName}`} value={p.status} onChange={(e) => move(p, e.target.value)}>
                                                {APP_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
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

export default HiringBoard;
