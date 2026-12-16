import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label } from '../crm/shared';
import { HR } from './shared';

const BLANK = { tag: '', name: '', kind: '', serial: '', branch: '' };

const Assets = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/assets`);
    const meta = useAdminData(`${HR}/meta`).data?.data;
    const people = useAdminData(`${HR}/org`).data?.data || [];
    const [form, setForm] = useState(BLANK);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const edit = can(user, 'hrm', 'write');
    const assets = res?.data;
    const move = (asset, body) => send(`${HR}/assets/${asset._id}/move`, { body });

    return (
        <>
            <PageTitle title="Assets" sub="Laptops, phones, access cards: who has what." />
            {edit && meta && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/assets`, { body: { ...form, branch: form.branch || meta.branches[0]?._id } })) setForm(BLANK); }}>
                    <h2>Add an asset</h2>
                    <div className="adm-grid">
                        <Field label="Tag *"><input required maxLength={40} value={form.tag} onChange={set('tag')} /></Field>
                        <Field label="What it is *"><input required maxLength={200} value={form.name} onChange={set('name')} /></Field>
                        <Field label="Kind"><input maxLength={60} value={form.kind} onChange={set('kind')} /></Field>
                        <Field label="Serial number"><input maxLength={80} value={form.serial} onChange={set('serial')} /></Field>
                        <Field label="Branch"><select value={form.branch} onChange={set('branch')}>{meta.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Add asset</button></div>
                </form>
            )}
            <ErrorNote>{error}</ErrorNote>
            {!assets ? <Spinner /> : assets.length === 0 ? <Empty title="No assets yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Asset</th><th scope="col">Status</th><th scope="col">With</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {assets.map((a) => (
                                <tr key={a._id}>
                                    <td><span className="adm-strong">{a.tag} · {a.name}</span><span className="adm-sub">{[a.kind, a.serial].filter(Boolean).join(' · ')}</span></td>
                                    <td><Badge value={a.status === 'available' ? 'active' : a.status === 'assigned' ? 'draft' : 'closed'} label={label(a.status)} /></td>
                                    <td>{a.holder?.name || '–'}</td>
                                    <td className="adm-actions">
                                        {edit && a.status === 'available' && (
                                            <>
                                                <select aria-label={`Issue ${a.tag} to`} value="" onChange={(e) => move(a, { employee: e.target.value })}>
                                                    <option value="" disabled>Issue to…</option>
                                                    {people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                                                </select>
                                                <button type="button" onClick={() => window.confirm(`Retire ${a.tag}?`) && move(a, { action: 'retire' })}>Retire</button>
                                            </>
                                        )}
                                        {edit && a.status === 'assigned' && <button type="button" onClick={() => move(a, { action: 'return' })}>Returned</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
};

export default Assets;
