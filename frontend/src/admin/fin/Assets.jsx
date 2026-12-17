import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { dateInput } from '../crm/shared';
import { showDay } from '../hr/shared';
import { FIN, amt, useFinMeta } from './shared';

const BLANK = { branch: '', tag: '', name: '', category: '', purchaseDate: dateInput(new Date()), cost: '', salvage: '', lifeYears: 3, method: 'straight', wdvRate: '', costBooked: 'none' };

const Schedule = ({ id }) => {
    const { data, error } = useAdminData(`${FIN}/assets/${id}/schedule`);
    const view = data?.data;
    if (!view) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
    return (
        <div className="adm-table-wrap">
            <table className="adm-table">
                <thead><tr><th scope="col">Month</th><th scope="col">Depreciation</th><th scope="col">Book value after</th></tr></thead>
                <tbody>{view.rows.map((r) => <tr key={r.month}><td>{r.month}</td><td>{amt(r.depreciation, view.currency)}</td><td>{amt(r.bookValue, view.currency)}</td></tr>)}</tbody>
            </table>
        </div>
    );
};

const Assets = ({ user }) => {
    const meta = useFinMeta();
    const { res, error, send } = useSend(`${FIN}/assets`);
    const [form, setForm] = useState(BLANK);
    const [open, setOpen] = useState('');
    const edit = can(user, 'fin', 'write');
    const approve = can(user, 'fin', 'approve');
    const rows = res?.data;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const dispose = (a) => {
        const proceeds = window.prompt(`Sold for how much (${a.currency})? Enter 0 if it was scrapped.`, '0');
        if (proceeds === null) return;
        send(`${FIN}/assets/${a._id}/dispose`, { body: { date: dateInput(new Date()), proceeds } });
    };
    return (
        <>
            <PageTitle title="Fixed assets" sub="Equipment and other assets, with monthly depreciation posted to the books." />
            <ErrorNote>{error}</ErrorNote>
            {edit && meta && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${FIN}/assets`, { body: { ...form, branch: form.branch || meta.branches[0]?._id } })) setForm(BLANK); }}>
                    <h2>Add an asset</h2>
                    <div className="adm-grid">
                        <Field label="Branch"><select value={form.branch} onChange={set('branch')}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                        <Field label="Tag *" hint="Use the same tag as the equipment record in HR to see who holds it."><input required maxLength={40} value={form.tag} onChange={set('tag')} /></Field>
                        <Field label="What it is *"><input required maxLength={200} value={form.name} onChange={set('name')} /></Field>
                        <Field label="Category"><input maxLength={60} value={form.category} onChange={set('category')} /></Field>
                        <Field label="Purchase date *"><input type="date" required value={form.purchaseDate} onChange={set('purchaseDate')} /></Field>
                        <Field label="Cost *"><input type="number" required min="0" step="any" value={form.cost} onChange={set('cost')} /></Field>
                        <Field label="Scrap value" hint="What it is worth at the end of its life."><input type="number" min="0" step="any" value={form.salvage} onChange={set('salvage')} /></Field>
                        <Field label="Life in years *"><input type="number" required min="1" max="60" value={form.lifeYears} onChange={set('lifeYears')} /></Field>
                        <Field label="Method"><select value={form.method} onChange={set('method')}><option value="straight">Straight line</option><option value="wdv">Written-down value</option></select></Field>
                        {form.method === 'wdv' && <Field label="Yearly rate % *"><input type="number" required min="0" max="100" step="any" value={form.wdvRate} onChange={set('wdvRate')} /></Field>}
                        <Field label="Cost in the books" hint="Choose “Brought in” for an asset bought before you started using this system: it is added against opening balances. Choose “Already booked” if a journal debited Fixed assets.">
                            <select value={form.costBooked} onChange={set('costBooked')}><option value="none">Not posted (depreciation only)</option><option value="opening">Brought in (opening balance)</option><option value="booked">Already booked to Fixed assets</option></select>
                        </Field>
                    </div>
                    <p className="adm-muted">Depreciation starts in the month of purchase. Method, life and rate are for your CA to decide.</p>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add asset</button></div>
                </form>
            )}
            {!rows ? <Spinner /> : rows.length === 0 ? <Empty title="No assets yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Asset</th><th scope="col">Bought</th><th scope="col">Cost</th><th scope="col">Depreciation so far</th><th scope="col">Book value</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {rows.map((a) => (
                                <tr key={a._id}>
                                    <td><span className="adm-strong">{a.tag} · {a.name}</span><span className="adm-sub">{a.category}{a.heldBy ? ` · with ${a.heldBy}` : ''}</span></td>
                                    <td>{showDay(a.purchaseDate)}</td>
                                    <td>{amt(a.cost, a.currency)}</td>
                                    <td>{amt(a.depreciation, a.currency)}</td>
                                    <td>{amt(a.bookValue, a.currency)}</td>
                                    <td><Badge value={a.status === 'active' ? 'active' : 'closed'} label={a.status === 'active' ? 'In use' : `Disposed ${showDay(a.disposedOn)}`} /></td>
                                    <td className="adm-actions">
                                        <button type="button" onClick={() => setOpen(open === a._id ? '' : a._id)}>{open === a._id ? 'Hide plan' : 'Plan'}</button>
                                        {approve && a.status === 'active' && <button type="button" onClick={() => dispose(a)}>Sold or scrapped</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {open && <section className="adm-card"><h2>Depreciation plan</h2><Schedule id={open} /></section>}
        </>
    );
};

export default Assets;
