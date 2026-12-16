// A small editable list inside a settings form, one row per entry.
const RowList = ({ title, hint, columns, rows, onChange, addLabel }) => {
    const set = (i, key, value) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)));
    return (
        <fieldset className="fin-rows">
            <legend>{title}</legend>
            {hint && <p className="adm-muted">{hint}</p>}
            {rows.map((row, i) => (
                // Rows are only appended or removed whole, so the position identifies them.
                <div className="fin-row" key={i}>
                    {columns.map(([key, label, { options, ...props } = {}]) => (options ? (
                        <select key={key} required={key === columns[0][0]} aria-label={`${title} ${i + 1} ${label}`} value={row[key] ?? options[0][0]} onChange={(e) => set(i, key, e.target.value)}>
                            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                        </select>
                    ) : (
                        <input key={key} required={key === columns[0][0]} aria-label={`${title} ${i + 1} ${label}`} placeholder={label} value={row[key] ?? ''} onChange={(e) => set(i, key, e.target.value)} {...props} />
                    )))}
                    <button type="button" className="adm-btn" onClick={() => onChange(rows.filter((_, n) => n !== i))}>Remove</button>
                </div>
            ))}
            <button type="button" className="adm-btn" onClick={() => onChange([...rows, Object.fromEntries(columns.filter(([, , p]) => p?.options).map(([key, , p]) => [key, p.options[0][0]]))])}>{addLabel}</button>
        </fieldset>
    );
};

export default RowList;
