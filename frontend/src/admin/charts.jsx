// Small bar charts in plain HTML: they resize with the page and need no chart library.
// Values are written out (on the bars, in the hover note or in the table), so colour never carries them alone.
import './charts.css';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

// Upright bars over time. `series` is [{ key, name }]; each row has a `label` and one number per series.
export const Columns = ({ title, rows, series, format = (v) => v }) => {
    const top = Math.max(0, ...rows.flatMap((r) => series.map((s) => r[s.key])));
    if (!top) return <p className="adm-muted">Nothing to show for this period.</p>;
    const describe = (r) => `${r.label}: ${series.map((s) => `${series.length > 1 ? `${s.name} ` : ''}${format(r[s.key])}`).join(', ')}`;

    return (
        <figure className="chart">
            {series.length > 1 && (
                <ul className="chart-legend">{series.map((s, i) => <li key={s.key}><i className={`chart-s${i + 1}`} />{s.name}</li>)}</ul>
            )}
            <div className="chart-cols" role="img" aria-label={`${title}. ${rows.map(describe).join('; ')}`}>
                <div className="chart-scale" aria-hidden="true"><span>{compact.format(top)}</span><span>{compact.format(top / 2)}</span><span>0</span></div>
                {rows.map((r) => (
                    <div key={r.label} className="chart-col" tabIndex={0} aria-label={describe(r)}>
                        <div className="chart-bars">
                            {series.map((s, i) => <i key={s.key} className={`chart-s${i + 1}`} style={{ height: `${Math.max(0, r[s.key] / top) * 100}%` }} />)}
                        </div>
                        <small>{r.short ?? r.label}</small>
                        <span className="chart-tip" aria-hidden="true">
                            <b>{r.label}</b>
                            {series.map((s) => <span key={s.key}>{series.length > 1 && `${s.name}: `}{format(r[s.key])}</span>)}
                        </span>
                    </div>
                ))}
            </div>
            <details className="chart-table">
                <summary>Show as table</summary>
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">{title}</th>{series.map((s) => <th key={s.key} scope="col">{s.name}</th>)}</tr></thead>
                        <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th>{series.map((s) => <td key={s.key}>{format(r[s.key])}</td>)}</tr>)}</tbody>
                    </table>
                </div>
            </details>
        </figure>
    );
};

// Lying bars, one measure, each with its value written beside it.
export const Bars = ({ rows, format = (v) => v }) => {
    const top = Math.max(0, ...rows.map((r) => r.value));
    if (!top) return <p className="adm-muted">Nothing to show yet.</p>;
    return (
        <ul className="chart-rows">
            {rows.map((r) => (
                <li key={r.label}>
                    <span>{r.label}</span>
                    <span className="chart-track" aria-hidden="true"><i style={{ width: `${(r.value / top) * 100}%` }} /></span>
                    <strong>{format(r.value)}</strong>
                </li>
            ))}
        </ul>
    );
};
