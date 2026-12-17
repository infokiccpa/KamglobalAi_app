import { useState } from 'react';
import { useSend } from '../useSend';
import { PageTitle, Spinner, ErrorNote, Empty } from '../AdminUi';
import { HR } from './shared';

const Plan = ({ view, send }) => {
    const [rows, setRows] = useState(() => view.rows.map((r) => ({ ...r, budgeted: r.budgeted ?? '' })));
    const [saved, setSaved] = useState(false);
    const [add, setAdd] = useState({ branch: view.branches[0]?._id || '', department: '' });
    const branchName = (id) => view.branches.find((b) => b._id === id)?.name || '';
    const set = (i, value) => { setRows((all) => all.map((r, n) => (n === i ? { ...r, budgeted: value } : r))); setSaved(false); };
    return (
        <section className="adm-card adm-form">
            <h2>Planned and actual headcount</h2>
            <p className="adm-muted">Enter how many people each department should have. The actual count is everyone not yet exited. “Hiring” counts vacancies on jobs that are published now from approved hiring requests.</p>
            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead><tr><th scope="col">Branch</th><th scope="col">Department</th><th scope="col">Planned</th><th scope="col">Actual</th><th scope="col">Gap</th><th scope="col">Hiring</th></tr></thead>
                    <tbody>
                        {rows.map((r, i) => {
                            const gap = r.budgeted === '' ? null : Number(r.budgeted) - r.actual;
                            return (
                                <tr key={`${r.branch}:${r.department}`}>
                                    <td>{branchName(r.branch)}</td><td>{r.department || '(no department)'}</td>
                                    <td><input type="number" min="0" max="10000" aria-label={`Planned for ${r.department || 'no department'} in ${branchName(r.branch)}`} value={r.budgeted} onChange={(e) => set(i, e.target.value)} /></td>
                                    <td>{r.actual}</td>
                                    <td>{gap === null ? '–' : gap > 0 ? `${gap} short` : gap < 0 ? `${-gap} over` : 'Full'}</td>
                                    <td>{r.hiring || '–'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <div className="adm-filters">
                <select aria-label="Branch of the new line" value={add.branch} onChange={(e) => setAdd((a) => ({ ...a, branch: e.target.value }))}>{view.branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select>
                <input aria-label="Department of the new line" placeholder="Department" maxLength={80} value={add.department} onChange={(e) => setAdd((a) => ({ ...a, department: e.target.value }))} />
                <button type="button" className="adm-btn" disabled={!add.department.trim() || rows.some((r) => r.branch === add.branch && r.department === add.department.trim())} onClick={() => { setRows((all) => [...all, { branch: add.branch, department: add.department.trim(), budgeted: '', actual: 0, hiring: 0 }]); setAdd((a) => ({ ...a, department: '' })); }}>Add department</button>
            </div>
            {saved && <p className="adm-success" role="status">Plan saved.</p>}
            <div className="adm-form-actions"><button type="button" className="adm-btn adm-btn--primary" onClick={async () => { if (await send(`${HR}/manpower`, { method: 'PUT', body: { rows: rows.map((r) => ({ branch: r.branch, department: r.department, budgeted: r.budgeted })) } })) setSaved(true); }}>Save plan</button></div>
        </section>
    );
};

const Manpower = () => {
    const { res, error, send } = useSend(`${HR}/manpower`);
    const view = res?.data;
    return (
        <>
            <PageTitle title="Manpower plan" sub="Planned against actual headcount by branch and department." />
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : view.rows.length === 0 && view.branches.length === 0 ? <Empty title="No branches" /> : <Plan view={view} send={send} />}
        </>
    );
};

export default Manpower;
