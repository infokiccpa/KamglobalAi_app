import { Link, useSearchParams } from 'react-router-dom';
import { Users, Target, Trophy, Percent, AlarmClock, FileDown } from 'lucide-react';
import { useAdminData } from '../useAdminData';
import { PageTitle, Spinner, ErrorNote } from '../AdminUi';
import { toQuery } from '../format';
import { CRM, useCrmMeta, moneyMap } from './shared';

const Breakdown = ({ title, rows }) => (
    <section className="adm-card">
        <h2>{title}</h2>
        {rows.length === 0 ? <p className="adm-muted">No leads in this period.</p> : (
            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead><tr><th scope="col">{title.replace('By ', '')}</th><th scope="col">Leads</th><th scope="col">Won</th><th scope="col">Lost</th></tr></thead>
                    <tbody>
                        {rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.leads}</td><td>{r.won}</td><td>{r.lost}</td></tr>)}
                    </tbody>
                </table>
            </div>
        )}
    </section>
);

const Overview = () => {
    const [params, setParams] = useSearchParams();
    const meta = useCrmMeta();
    const filters = { from: params.get('from') || '', to: params.get('to') || '', owner: params.get('owner') || '' };
    const { data, error, loading } = useAdminData(`${CRM}/summary${toQuery(filters)}`);
    const s = data?.data;

    const setFilter = (key, value) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };

    const cards = s ? [
        { icon: Users, label: 'Leads', value: s.total, to: '/admin/crm/leads' },
        { icon: Target, label: 'Open leads', value: s.open, to: '/admin/crm/pipeline' },
        { icon: Trophy, label: 'Won', value: s.won, to: '/admin/crm/leads?stage=Won' },
        { icon: Percent, label: 'Conversion (won of closed)', value: `${s.conversionRate}%`, to: '/admin/crm/pipeline' },
        { icon: AlarmClock, label: 'Overdue follow-ups', value: s.overdue, to: '/admin/crm/followups?when=overdue' },
    ] : [];

    return (
        <>
            <PageTitle title="CRM overview" sub="Sales pipeline and results. Dates filter by when the lead or deal was created."
                actions={s && (
                    <button type="button" className="adm-btn" onClick={() => window.print()}><FileDown size={16} aria-hidden="true" /> Save as PDF</button>
                )}
            />
            <p className="crm-print-only">
                Period: {filters.from || 'start'} to {filters.to || 'today'} · Owner: {meta?.owners.find((o) => o._id === filters.owner)?.name || 'All'}
            </p>
            <div className="adm-filters">
                <label>From <input type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} /></label>
                <label>To <input type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} /></label>
                {meta && (
                    <select aria-label="Owner" value={filters.owner} onChange={(e) => setFilter('owner', e.target.value)}>
                        <option value="">All owners</option>
                        {meta.owners.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
                    </select>
                )}
            </div>
            <ErrorNote>{error}</ErrorNote>
            {loading ? <Spinner /> : s && (
                <>
                    <div className="adm-stats">
                        {cards.map(({ icon: Icon, label, value, to }) => (
                            <Link key={label} to={to} className="adm-stat">
                                <Icon size={20} aria-hidden="true" />
                                <strong>{value}</strong>
                                <span>{label}</span>
                            </Link>
                        ))}
                    </div>
                    <section className="adm-card">
                        <h2>Annual contract value</h2>
                        <dl className="adm-dl">
                            <div><dt>Open pipeline</dt><dd>{moneyMap(s.pipelineAcv)}</dd></div>
                            <div><dt>Won ({s.dealCount} {s.dealCount === 1 ? 'deal' : 'deals'})</dt><dd>{moneyMap(s.wonAcv)}</dd></div>
                        </dl>
                    </section>
                    <section className="adm-card">
                        <h2>Stages</h2>
                        <div className="adm-pipeline">
                            {Object.entries(s.byStage).map(([stage, count]) => (
                                <Link key={stage} to={`/admin/crm/leads?stage=${encodeURIComponent(stage)}`}><span>{stage}</span><strong>{count}</strong></Link>
                            ))}
                        </div>
                    </section>
                    <Breakdown title="By owner" rows={s.byOwner} />
                    <Breakdown title="By source" rows={s.bySource} />
                    <Breakdown title="By lead status" rows={s.byStatus} />
                    <Breakdown title="By country" rows={s.byCountry} />
                </>
            )}
        </>
    );
};

export default Overview;
