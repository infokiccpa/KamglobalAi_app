import { Empty } from '../AdminUi';
import { amt } from '../fin/shared';

// One person's year from approved payroll: pay lines, deductions and tax withheld.
const YearStatement = ({ view }) => (view.months.length === 0 ? <Empty title="No approved payroll in this year" /> : (
    <>
        <p><strong>{view.employee.name}</strong> ({view.employee.code}) · {view.from} to {view.to} · {view.months.length} month(s)</p>
        <div className="adm-table-wrap">
            <table className="adm-table">
                <tbody>
                    {view.earnings.map((l) => <tr key={`e${l.name}`}><td>{l.name}</td><td>{amt(l.amount, view.currency)}</td></tr>)}
                    <tr><th scope="row">Gross pay</th><th>{amt(view.gross, view.currency)}</th></tr>
                    {view.deductions.map((l) => <tr key={`d${l.name}`}><td>{l.name}</td><td>{amt(l.amount, view.currency)}</td></tr>)}
                    <tr><th scope="row">Net pay</th><th>{amt(view.net, view.currency)}</th></tr>
                    <tr><th scope="row">Tax withheld (TDS)</th><th>{amt(view.tds, view.currency)}</th></tr>
                </tbody>
            </table>
        </div>
        <div className="adm-form-actions fin-noprint"><button type="button" className="adm-btn" onClick={() => window.print()}>Print or save as PDF</button></div>
    </>
));

export default YearStatement;
