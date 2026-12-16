import { useState } from 'react';
import { Download } from 'lucide-react';
import { useAdminData } from '../useAdminData';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { Bars } from '../charts';
import { APP_SOURCES, sourceLabel, appStatusLabel, toQuery } from '../format';

const COLUMNS = [['total', 'Candidates'], ['interview', 'Reached interview'], ['hired', 'Hired'], ['rejected', 'Rejected']];

const Table = ({ title, rows }) => (
    <section className="adm-card">
        <h2>{title}</h2>
        <div className="adm-table-wrap">
            <table className="adm-table">
                <thead><tr><th scope="col">Name</th>{COLUMNS.map(([k, t]) => <th scope="col" key={k}>{t}</th>)}</tr></thead>
                <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td>{COLUMNS.map(([k]) => <td key={k}>{r[k]}</td>)}</tr>)}</tbody>
            </table>
        </div>
    </section>
);

const Reports = () => {
    const [filters, setFilters] = useState({ from: '', to: '', job: '', source: '' });
    const { data, error, loading } = useAdminData(`/api/admin/applications/reports${toQuery(filters)}`);
    const jobs = useAdminData('/api/admin/jobs').data?.data || [];
    const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
    const r = data?.data;
    const sources = r?.sources.map((s) => ({ ...s, name: sourceLabel(s.name) }));

    const exportExcel = async () => {
        const XLSX = await import('xlsx');
        const book = XLSX.utils.book_new();
        const sheet = (name, rows) => XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), name);
        const named = (rows) => rows.map((row) => Object.fromEntries([['Name', row.name], ...COLUMNS.map(([k, t]) => [t, row[k]])]));
        sheet('Summary', [{ Candidates: r.total, Hired: r.hired, 'Average days to hire': r.daysToHire ?? '', 'Offers sent': r.offers.sent, Accepted: r.offers.accepted, Declined: r.offers.declined }]);
        sheet('Stages', r.funnel.map((f) => ({ Stage: appStatusLabel(f.stage), Candidates: f.count })));
        sheet('Sources', named(sources));
        sheet('Jobs', named(r.jobs));
        XLSX.writeFile(book, 'recruitment-report.xlsx');
    };

    return (
        <>
            <PageTitle
                title="Recruitment reports"
                sub="For the candidates who applied in the chosen period."
                actions={r?.total > 0 && <button type="button" className="adm-btn" onClick={exportExcel}><Download size={16} aria-hidden="true" /> Export to Excel</button>}
            />
            <div className="adm-filters">
                <Field label="From"><input type="date" value={filters.from} onChange={set('from')} /></Field>
                <Field label="To"><input type="date" value={filters.to} onChange={set('to')} /></Field>
                <Field label="Job"><select value={filters.job} onChange={set('job')}><option value="">All jobs</option>{jobs.map((j) => <option key={j._id} value={j._id}>{j.title} ({j.location})</option>)}</select></Field>
                <Field label="Source"><select value={filters.source} onChange={set('source')}><option value="">All sources</option>{APP_SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {loading && <Spinner />}
            {r && r.total === 0 && <Empty title="No candidates in this period" />}
            {r && r.total > 0 && (
                <>
                    <div className="adm-split">
                        <section className="adm-card">
                            <h2>How far candidates got</h2>
                            <Bars rows={r.funnel.map((f) => ({ label: appStatusLabel(f.stage), value: f.count }))} />
                        </section>
                        <section className="adm-card">
                            <h2>Summary</h2>
                            <dl className="adm-dl adm-dl--plain">
                                <div><dt>Candidates</dt><dd>{r.total}</dd></div>
                                <div><dt>Hired</dt><dd>{r.hired}</dd></div>
                                <div><dt>Average days from applying to hired</dt><dd>{r.daysToHire ?? '—'}</dd></div>
                                <div><dt>Offers sent</dt><dd>{r.offers.sent}</dd></div>
                                <div><dt>Offers accepted</dt><dd>{r.offers.accepted}</dd></div>
                                <div><dt>Offers declined</dt><dd>{r.offers.declined}</dd></div>
                            </dl>
                        </section>
                    </div>
                    <Table title="By source" rows={sources} />
                    <Table title="By job" rows={r.jobs} />
                </>
            )}
        </>
    );
};

export default Reports;
