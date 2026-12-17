import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { downloadFile } from '../session';
import { PageTitle, Spinner, ErrorNote, Empty, Field } from '../AdminUi';
import { thisMonth } from '../hr/shared';
import { PAY } from './Payroll';
import YearStatement from './YearStatement';
import { amt } from '../fin/shared';

const money = (value, currency) => amt(value, currency);

const Annual = ({ branch, people }) => {
    const [employee, setEmployee] = useState('');
    const [year, setYear] = useState(() => (new Date().getUTCMonth() >= 3 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1));
    const { data, error } = useAdminData(employee ? `${PAY}/annual?employee=${employee}&year=${year}` : null);
    const view = data?.data;
    return (
        <section className="adm-card">
            <h2>Yearly pay and tax statement</h2>
            <p className="adm-muted fin-noprint">The year’s pay and tax from approved payroll runs, for the tax year starting in the month set under Rules. It helps your CA prepare Form 16; it is not Form 16, which comes from the tax portal after TDS returns are filed.</p>
            <div className="adm-filters fin-noprint">
                <Field label="Employee"><select value={employee} onChange={(e) => setEmployee(e.target.value)}><option value="">Choose…</option>{people.filter((p) => p.branch === branch).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                <Field label="Tax year starting"><input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(Number(e.target.value))} /></Field>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {employee && !view && <Spinner />}
            {view && <YearStatement view={view} />}
        </section>
    );
};

const Statutory = () => {
    const setup = useAdminData(`${PAY}/setup`).data?.data;
    const [branch, setBranch] = useState('');
    const [from, setFrom] = useState(() => `${thisMonth().slice(0, 4)}-01`);
    const [to, setTo] = useState(thisMonth);
    const [name, setName] = useState('');
    const [problem, setProblem] = useState('');
    const chosen = branch || setup?.branches?.[0]?._id || '';
    // The people of the chosen branch come from the payroll setup, which anyone who may open this page can read.
    const people = (useAdminData(chosen ? `${PAY}/setup?branch=${chosen}` : null).data?.data?.employees || []).map((p) => ({ _id: p._id, name: p.name, branch: chosen }));
    const query = chosen ? `${PAY}/statutory?branch=${chosen}&from=${from}&to=${to}` : null;
    const { data, error } = useAdminData(query && (name ? `${query}&name=${encodeURIComponent(name)}` : query));
    const view = data?.data;
    const names = view?.names || [];
    const download = () => downloadFile(`${query}&name=${encodeURIComponent(name)}&format=csv`, 'statement.csv').catch((err) => setProblem(err.message));

    return (
        <>
            <PageTitle title="Statutory statements" sub="What each payroll rule withheld, person by person, from approved runs. Hand the file to your CA or use it to prepare challans and returns." />
            <ErrorNote>{error || problem}</ErrorNote>
            <section className="adm-card">
                <div className="adm-filters">
                    <Field label="Branch"><select value={chosen} onChange={(e) => { setBranch(e.target.value); setName(''); }}>{(setup?.branches || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
                    <Field label="From"><input type="month" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
                    <Field label="To"><input type="month" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
                    <Field label="Rule"><select value={name} onChange={(e) => setName(e.target.value)}><option value="">Choose…</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
                </div>
                {!view ? <Spinner /> : !name ? <p className="adm-muted">{names.length ? 'Choose a rule to see who it was withheld from.' : 'No approved payroll in these months yet.'}</p> : view.rows.length === 0 ? <Empty title="Nothing withheld under this rule" /> : (
                    <>
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead><tr><th scope="col">Employee</th><th scope="col">{view.mayId ? view.idLabel : ''}</th><th scope="col">Months</th><th scope="col">Gross pay</th><th scope="col">Employee share</th><th scope="col">Employer share</th><th scope="col">Total</th></tr></thead>
                                <tbody>
                                    {view.rows.map((r) => <tr key={r.employee}><td><span className="adm-strong">{r.name}</span><span className="adm-sub">{r.code}</span></td><td>{r.idNumber}</td><td>{r.months}</td><td>{money(r.gross, view.currency)}</td><td>{money(r.employeeShare, view.currency)}</td><td>{money(r.employerShare, view.currency)}</td><td>{money(r.total, view.currency)}</td></tr>)}
                                    <tr><th scope="row" colSpan={4}>Total</th><th>{money(view.totals.employeeShare, view.currency)}</th><th>{money(view.totals.employerShare, view.currency)}</th><th>{money(view.totals.total, view.currency)}</th></tr>
                                </tbody>
                            </table>
                        </div>
                        <div className="adm-form-actions"><button type="button" className="adm-btn adm-btn--primary" onClick={download}>Download CSV</button></div>
                        <p className="adm-muted">Rates and heads come from the rules set under Payroll → Rules. The file is not in the portal’s upload format (for example the PF ECR or ESI return): your CA can use these totals to prepare it.</p>
                    </>
                )}
            </section>
            {chosen && <Annual branch={chosen} people={people} />}
        </>
    );
};

export default Statutory;
