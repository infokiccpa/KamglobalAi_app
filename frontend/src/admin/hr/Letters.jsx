import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSend } from '../useSend';
import { can } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import { label } from '../crm/shared';
import { HR, showDay } from './shared';

const STATUS = { requested: 'draft', issued: 'active', declined: 'closed' };

const Letters = ({ user }) => {
    const { res, error, send } = useSend(`${HR}/letters`);
    const [form, setForm] = useState({ type: 'employment', purpose: '' });
    const view = res?.data;
    const manage = can(user, 'hrm', 'write');
    return (
        <>
            <PageTitle title="Letters & certificates" sub="Ask HR for a salary certificate, experience letter or address proof. HR prepares it and you print it from here." />
            <ErrorNote>{error}</ErrorNote>
            {view?.canFile && (
                <form className="adm-card adm-form" onSubmit={async (e) => { e.preventDefault(); if (await send(`${HR}/letters`, { body: form })) setForm((f) => ({ ...f, purpose: '' })); }}>
                    <h2>Ask for a letter</h2>
                    <div className="adm-grid">
                        <Field label="Letter *"><select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>{view.types.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}</select></Field>
                        <Field label="What it is for" hint="For example: a bank loan, a visa application."><input maxLength={200} value={form.purpose} onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))} /></Field>
                    </div>
                    <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Send request</button></div>
                </form>
            )}
            {!view ? <Spinner /> : view.rows.length === 0 ? <Empty title="No letters yet" /> : (
                <div className="adm-table-wrap">
                    <table className="adm-table">
                        <thead><tr><th scope="col">Letter</th><th scope="col">Employee</th><th scope="col">Asked</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                            {view.rows.map((r) => (
                                <tr key={r._id}>
                                    <td><span className="adm-strong">{r.title}</span><span className="adm-sub">{r.purpose}</span></td>
                                    <td>{r.employee?.name}</td>
                                    <td>{showDay(r.createdAt.slice(0, 10))}</td>
                                    <td><Badge value={STATUS[r.status]} label={label(r.status)} /><span className="adm-sub">{r.note}</span></td>
                                    <td className="adm-actions">
                                        {r.status === 'issued' && <Link to={`/admin/hr/letters/${r._id}`}>Open and print</Link>}
                                        {r.status === 'requested' && !r.mine && manage && <Link to={`/admin/hr/letters/${r._id}`}>Prepare</Link>}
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

export default Letters;
