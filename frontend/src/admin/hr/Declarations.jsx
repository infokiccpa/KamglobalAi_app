import { useState } from 'react';
import { useSend } from '../useSend';
import { adminRequest, downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field, Badge } from '../AdminUi';
import RowList from '../fin/RowList';
import { label } from '../crm/shared';
import { HR } from './shared';

const SECTIONS = ['80C', '80D', '80CCD(1B)', '80E', '80G', '24(b) home loan interest', 'HRA rent paid', 'Other'];
const COLUMNS = [
    ['section', 'Section', { options: SECTIONS.map((s) => [s, s]) }],
    ['description', 'Details', { maxLength: 200 }],
    ['amount', 'Amount declared', { type: 'number', min: 0, step: 'any' }],
];
const STATUS = { draft: 'draft', submitted: 'draft', verified: 'active', rejected: 'closed' };

const Proof = ({ declaration, item, editable, onChange, setProblem }) => {
    const upload = async (file) => {
        if (!file) return;
        const body = new FormData();
        body.append('file', file);
        try {
            await adminRequest(`${HR}/declarations/${declaration._id}/items/${item._id}/proof`, { body });
            onChange();
        } catch (err) {
            setProblem(err.message);
        }
    };
    return (
        <li>
            {item.section}: {item.description || '–'} · {item.amount}
            {item.hasProof ? <> · <button type="button" className="adm-link" onClick={() => downloadFile(`${HR}/declarations/${declaration._id}/items/${item._id}/proof`, 'proof').catch((e) => setProblem(e.message))}>Proof</button></> : <span className="adm-sub">No proof yet</span>}
            {editable && <input type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label={`Proof for ${item.section}`} onChange={(e) => upload(e.target.files[0])} />}
        </li>
    );
};

const Editor = ({ mine, year, send, reload, setProblem }) => {
    const [items, setItems] = useState(() => mine?.items.map((i) => ({ _id: i._id, section: i.section, description: i.description, amount: i.amount })) || []);
    return (
        <>
            <RowList title="Items" columns={COLUMNS} rows={items} onChange={setItems} addLabel="Add item" />
            <div className="adm-form-actions">
                <button type="button" className="adm-btn" onClick={async () => { setProblem(''); await send(`${HR}/declarations`, { method: 'PUT', body: { year, items } }); }}>Save</button>
                {mine?.items.length > 0 && <button type="button" className="adm-btn adm-btn--primary" onClick={() => send(`${HR}/declarations/${mine._id}/submit`)}>Send to HR</button>}
            </div>
            {mine?.items.length > 0 && <ul className="hr-proofs">{mine.items.map((i) => <Proof key={i._id} declaration={mine} item={i} editable onChange={reload} setProblem={setProblem} />)}</ul>}
            <p className="adm-muted">Save the items first, then attach proof to each and send them to HR.</p>
        </>
    );
};

const Declarations = () => {
    const [year, setYear] = useState(() => (new Date().getUTCMonth() >= 3 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1));
    const { res, error, send, reload } = useSend(`${HR}/declarations?year=${year}`);
    const [problem, setProblem] = useState('');
    const view = res?.data;
    const mine = view?.mine;
    const locked = mine && ['submitted', 'verified'].includes(mine.status);
    const decide = async (row, status) => {
        const text = status === 'draft' ? window.prompt('What should the employee change?') : status === 'rejected' ? window.prompt('Why is it rejected?') : '';
        if (text === null) return;
        await send(`${HR}/declarations/${row._id}`, { method: 'PATCH', body: { status, note: text } });
    };
    return (
        <>
            <PageTitle title="Tax declaration" sub="India: declare your investments and expenses with proof, so tax is not over-deducted from salary." />
            <ErrorNote>{error || problem}</ErrorNote>
            <div className="adm-filters"><Field label="Tax year starting"><input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(Number(e.target.value))} /></Field></div>
            {!view ? <Spinner /> : (
                <>
                    {view.canFile && (
                        <section className="adm-card adm-form">
                            <h2>My declaration {mine && <Badge value={STATUS[mine.status]} label={label(mine.status)} />}</h2>
                            {mine?.note && <p className="adm-muted">HR: {mine.note}</p>}
                            <p className="adm-muted">Tax is lowered only if your branch has switched declarations on and HR has verified them. Your payroll team decides which sections count.</p>
                            {locked ? (
                                <ul className="hr-proofs">{mine.items.map((i) => <Proof key={i._id} declaration={mine} item={i} editable={false} onChange={reload} setProblem={setProblem} />)}</ul>
                            ) : (
                                <Editor key={`${year}-${mine?.updatedAt}`} mine={mine} year={year} send={send} reload={reload} setProblem={setProblem} />
                            )}
                        </section>
                    )}
                    {view.waiting.length > 0 && (
                        <section className="adm-card">
                            <h2>Declarations to check</h2>
                            {view.waiting.map((r) => (
                                <div key={r._id} className="hr-decl">
                                    <p><strong>{r.employeeName}</strong> ({r.code}) <Badge value={STATUS[r.status]} label={label(r.status)} /></p>
                                    <ul className="hr-proofs">{r.items.map((i) => <Proof key={i._id} declaration={r} item={i} editable={false} onChange={reload} setProblem={setProblem} />)}</ul>
                                    {r.status === 'submitted' && (
                                        <div className="adm-form-actions">
                                            <button type="button" className="adm-btn adm-btn--primary" onClick={() => decide(r, 'verified')}>Verify all as declared</button>
                                            <button type="button" className="adm-btn" onClick={() => decide(r, 'draft')}>Send back</button>
                                            <button type="button" className="adm-btn" onClick={() => decide(r, 'rejected')}>Reject</button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </section>
                    )}
                    {!view.canFile && view.waiting.length === 0 && <Empty title="Nothing to show" />}
                </>
            )}
        </>
    );
};

export default Declarations;
