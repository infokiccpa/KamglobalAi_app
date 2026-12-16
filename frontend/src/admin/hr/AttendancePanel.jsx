import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { Spinner, ErrorNote, Field } from '../AdminUi';
import { HR, showDay, thisMonth } from './shared';

const BLANK = { date: '', in: '', out: '', reason: '' };

// Own panel: check in/out and ask for corrections. With employeeId (HR): view and, if allowed, enter times.
const whereAmI = () => new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    return navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000 }
    );
});

const AttendancePanel = ({ employeeId, canMark = false }) => {
    const [month, setMonth] = useState(thisMonth);
    const who = employeeId ? `employee=${employeeId}&` : '';
    const { data, error, loading, stale, reload } = useAdminData(`${HR}/attendance?${who}month=${month}`);
    const [form, setForm] = useState(BLANK);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const view = (data || stale)?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const send = async (path, options, done) => {
        setActionError('');
        setNotice('');
        setBusy(true);
        try {
            await adminRequest(`${HR}${path}`, options);
            setNotice(done);
            reload();
            return true;
        } catch (err) {
            setActionError(err.message);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const punch = async () => {
        const done = view.checkedIn ? 'Checked out.' : 'Checked in.';
        setActionError('');
        setNotice('');
        setBusy(true);
        const call = (body) => adminRequest(`${HR}/attendance/punch`, { method: 'POST', body });
        try {
            await call().catch(async (err) => {
                const place = err.message.startsWith('Check in from the office') ? await whereAmI() : null;
                if (!place) throw err;
                return call(place);
            });
            setNotice(done);
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const submit = async (e) => {
        e.preventDefault();
        const ok = employeeId
            ? await send('/attendance', { method: 'PUT', body: { ...form, employee: employeeId } }, 'Attendance saved.')
            : await send('/attendance/correction', { body: form }, 'Correction sent for approval.');
        if (ok) setForm(BLANK);
    };

    if (loading && !view) return <Spinner />;
    if (!view) return <ErrorNote>{error}</ErrorNote>;

    return (
        <section className="adm-card">
            <div className="hr-row">
                <h2>Attendance</h2>
                <input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} />
            </div>
            {!employeeId && (
                <p>
                    <button type="button" className="adm-btn adm-btn--primary" disabled={busy || view.doneToday} onClick={punch}>
                        {view.doneToday ? 'Done for today' : view.checkedIn ? 'Check out' : 'Check in'}
                    </button>
                </p>
            )}
            <ErrorNote>{actionError}</ErrorNote>
            {notice && <p className="adm-success" role="status">{notice}</p>}

            {!view.days.length ? <p className="adm-muted">Nothing recorded this month.</p> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead>
                            <tr><th scope="col">Date</th><th scope="col">In</th><th scope="col">Out</th><th scope="col">Note</th></tr>
                        </thead>
                        <tbody>
                            {view.days.map((d) => (
                                <tr key={d._id}>
                                    <td>{showDay(d.date)}</td>
                                    <td>{d.in || '–'}</td>
                                    <td>{d.out || '–'}</td>
                                    <td>
                                        {d.late && 'Late '}
                                        {d.source === 'hr' && 'Entered by HR '}
                                        {d.source === 'correction' && 'Corrected '}
                                        {d.request && <span className="adm-sub">Waiting: {d.request.in} – {d.request.out || '–'}</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {(!employeeId || canMark) && (
                <form className="adm-form" onSubmit={submit}>
                    <h3>{employeeId ? 'Enter attendance' : 'Ask for a correction'}</h3>
                    <div className="adm-grid">
                        <Field label="Date *"><input type="date" required max={view.today} value={form.date} onChange={set('date')} /></Field>
                        <Field label="In *"><input type="time" required value={form.in} onChange={set('in')} /></Field>
                        <Field label="Out"><input type="time" value={form.out} onChange={set('out')} /></Field>
                        {!employeeId && <Field label="Reason *"><input required maxLength={300} value={form.reason} onChange={set('reason')} /></Field>}
                    </div>
                    <div className="adm-form-actions">
                        <button type="submit" className="adm-btn" disabled={busy}>{employeeId ? 'Save attendance' : 'Send correction'}</button>
                    </div>
                </form>
            )}
        </section>
    );
};

export default AttendancePanel;
