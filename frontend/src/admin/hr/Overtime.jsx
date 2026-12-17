import { useState } from 'react';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label, dateInput } from '../crm/shared';
import { HR, showDay, thisMonth } from './shared';

const STATUS = { pending: 'draft', approved: 'active', rejected: 'closed' };

// Overtime waiting for the signed-in approver, with approve and reject buttons.
export const OvertimeWaiting = ({ rows, onDecide }) => {
    const reject = (id) => {
        const text = window.prompt('Reason for rejecting (the employee sees this):');
        if (text !== null) onDecide(id, 'rejected', text);
    };
    return (
        <div className="adm-table-wrap">
            <table className="adm-table">
                <thead><tr><th scope="col">Employee</th><th scope="col">Day</th><th scope="col">Hours</th><th scope="col">For</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r._id}>
                            <td className="adm-strong">{r.employee?.name}</td>
                            <td>{showDay(r.date)}<span className="adm-sub">{r.reason}</span></td>
                            <td>{r.hours}</td>
                            <td>{r.payout === 'compoff' ? 'Comp-off' : 'Pay'}</td>
                            <td className="adm-actions">
                                <button type="button" onClick={() => onDecide(r._id, 'approved')}>Approve</button>
                                <button type="button" className="adm-danger" onClick={() => reject(r._id)}>Reject</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

const Overtime = ({ user }) => {
    const [month, setMonth] = useState(thisMonth);
    const { res, error, send } = useSend(`${HR}/overtime?month=${month}`);
    const [form, setForm] = useState(() => ({ date: dateInput(new Date()), hours: '', payout: 'pay', reason: '' }));
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const view = res?.data;
    const decide = (id, status, note) => send(`${HR}/overtime/${id}`, { method: 'PATCH', body: { status, note } });

    return (
        <>
            <PageTitle title="Overtime" sub="Extra hours, paid with salary or taken later as a day off. A manager approves each one." />
            <ErrorNote>{error}</ErrorNote>
            {view?.canFile && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/overtime`, { body: form })) setForm((f) => ({ ...f, hours: '', reason: '' })); }}>
                    <h2>File overtime</h2>
                    <div className="adm-grid">
                        <Field label="Day *"><input type="date" required value={form.date} max={dateInput(new Date())} onChange={set('date')} /></Field>
                        <Field label="Extra hours *"><input type="number" required min="0.25" max="16" step="0.25" value={form.hours} onChange={set('hours')} /></Field>
                        <Field label="Take as" hint="Comp-off needs at least 4 hours; 8 hours = 1 day."><select value={form.payout} onChange={set('payout')}><option value="pay">Pay with salary</option><option value="compoff">Day off (comp-off)</option></select></Field>
                        <Field label="Reason" full><input maxLength={300} value={form.reason} onChange={set('reason')} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">File overtime</button></div>
                </form>
            )}
            {view?.waiting.length > 0 && (
                <section className="adm-card"><h2>Waiting for you</h2><OvertimeWaiting rows={view.waiting} onDecide={decide} /></section>
            )}
            <div className="adm-filters"><Field label="Month"><input type="month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} /></Field></div>
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No overtime this month" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Employee</th><th scope="col">Day</th><th scope="col">Hours</th><th scope="col">For</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {view.rows.map((r) => (
                                <tr key={r._id}>
                                    <td className="adm-strong">{r.employee?.name}</td>
                                    <td>{showDay(r.date)}<span className="adm-sub">{r.reason}</span></td>
                                    <td>{r.hours}</td>
                                    <td>{r.payout === 'compoff' ? `Comp-off${r.compOffDays ? ` (${r.compOffDays} d)` : ''}` : 'Pay'}</td>
                                    <td><Badge value={STATUS[r.status]} label={label(r.status)} /><span className="adm-sub">{r.decisionNote}</span></td>
                                    <td className="adm-actions">{r.status === 'pending' && (r.mine || can(user, 'hrm', 'write')) && <button type="button" onClick={() => decide(r._id, 'cancelled')}>Withdraw</button>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Overtime;
