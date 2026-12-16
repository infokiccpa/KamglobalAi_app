import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { Spinner, ErrorNote, Badge, Field } from '../AdminUi';
import { HR, showDay } from './shared';

const BLANK = { type: '', from: '', to: '', halfDay: false, reason: '' };

// Leave balances and requests of one person. Without employeeId it is the signed-in person's own.
const LeavePanel = ({ employeeId, canApply = true, canCancel = true, canAdjust = false }) => {
    const [year, setYear] = useState('');
    const who = employeeId ? `employee=${employeeId}&` : '';
    const { data, error, loading, stale, reload } = useAdminData(`${HR}/leave/summary?${who}year=${year}`);
    const [form, setForm] = useState(BLANK);
    const [adjust, setAdjust] = useState({ type: '', days: '', note: '' });
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const view = (data || stale)?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const send = async (path, options, done) => {
        setActionError('');
        setNotice('');
        try {
            await adminRequest(`${HR}${path}`, options);
            setNotice(done);
            reload();
            return true;
        } catch (err) {
            setActionError(err.message);
            return false;
        }
    };

    const apply = async (e) => {
        e.preventDefault();
        const body = { ...form, to: form.halfDay ? form.from : form.to || form.from, employee: employeeId };
        if (await send('/leave', { body }, 'Leave request sent for approval.')) setForm(BLANK);
    };

    const change = async (e) => {
        e.preventDefault();
        if (await send('/leave/adjust', { body: { ...adjust, year: view.year, employee: employeeId } }, 'Balance changed.')) setAdjust({ type: '', days: '', note: '' });
    };

    if (loading && !view) return <Spinner />;
    if (!view) return <ErrorNote>{error}</ErrorNote>;

    const typeSelect = (value, onChange) => (
        <select required value={value} onChange={onChange}>
            <option value="">Choose…</option>
            {view.balances.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
        </select>
    );

    return (
        <section className="adm-card">
            <div className="hr-row">
                <h2>Leave</h2>
                <select aria-label="Leave year" value={year || view.year} onChange={(e) => setYear(e.target.value)}>
                    {[-1, 0, 1].map((n) => {
                        const y = Number(view.today.slice(0, 4)) + n;
                        return <option key={y} value={y}>{y}</option>;
                    })}
                </select>
            </div>
            {!view.balances.length && <p className="adm-muted">No leave types yet. HR adds them under “HR settings”.</p>}
            <ul className="hr-stats">
                {view.balances.map((b) => (
                    <li key={b._id}>
                        <strong>{b.paid ? b.left : b.used}</strong>
                        <span>{b.name} {b.paid ? 'left' : 'taken'}</span>
                        <small>{b.paid ? `${b.used} used · ${b.pending} waiting · of ${b.entitled}` : `${b.pending} waiting`}</small>
                    </li>
                ))}
            </ul>

            <ErrorNote>{actionError}</ErrorNote>
            {notice && <p className="adm-success" role="status">{notice}</p>}

            {canApply && view.balances.length > 0 && (
                <form className="adm-form" onSubmit={apply}>
                    <h3>Apply for leave</h3>
                    <div className="adm-grid">
                        <Field label="Leave type *">{typeSelect(form.type, set('type'))}</Field>
                        <Field label="Reason"><input maxLength={500} value={form.reason} onChange={set('reason')} /></Field>
                        <Field label="From *"><input type="date" required value={form.from} onChange={set('from')} /></Field>
                        <Field label="To" hint="Leave empty for a single day.">
                            <input type="date" disabled={form.halfDay} min={form.from} value={form.halfDay ? form.from : form.to} onChange={set('to')} />
                        </Field>
                    </div>
                    <label className="crm-check"><input type="checkbox" checked={form.halfDay} onChange={(e) => setForm((f) => ({ ...f, halfDay: e.target.checked }))} /> Half day</label>
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn adm-btn--primary">Send request</button>
                    </div>
                </form>
            )}

            {view.requests.length > 0 && (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr><th scope="col">Dates</th><th scope="col">Type</th><th scope="col">Days</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                        </thead>
                        <tbody>
                            {view.requests.map((r) => (
                                <tr key={r._id}>
                                    <td>{showDay(r.from)}{r.to !== r.from && ` – ${showDay(r.to)}`}<span className="adm-sub">{r.reason}</span></td>
                                    <td>{r.type?.name}</td>
                                    <td>{r.days}</td>
                                    <td><Badge value={r.status} label={r.status} /><span className="adm-sub">{r.decisionNote}</span></td>
                                    <td className="adm-actions">
                                        {canCancel && (r.status === 'pending' || r.status === 'approved') && (
                                            <button type="button" className="adm-danger" onClick={() => window.confirm('Cancel this leave?') && send(`/leave/${r._id}`, { method: 'PATCH', body: { status: 'cancelled' } }, 'Leave cancelled.')}>Cancel</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {canAdjust && view.balances.length > 0 && (
                <form className="adm-form" onSubmit={change}>
                    <h3>Opening balance or correction for {view.year}</h3>
                    <div className="adm-filters">
                        <span>{typeSelect(adjust.type, (e) => setAdjust((a) => ({ ...a, type: e.target.value })))}</span>
                        <input type="number" step="0.5" required aria-label="Days to add or remove" placeholder="Days (+/-)" value={adjust.days} onChange={(e) => setAdjust((a) => ({ ...a, days: e.target.value }))} />
                        <input aria-label="Note" placeholder="Note" maxLength={300} value={adjust.note} onChange={(e) => setAdjust((a) => ({ ...a, note: e.target.value }))} />
                        <button type="submit" className="adm-btn">Change balance</button>
                    </div>
                </form>
            )}
        </section>
    );
};

export default LeavePanel;
