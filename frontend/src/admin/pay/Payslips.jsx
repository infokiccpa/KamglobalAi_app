import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { amt } from '../fin/shared';
import { PAY } from './Payroll';

// On My HR: the person's own approved payslips, one of which can be printed.
const Payslips = ({ name, code }) => {
    const { data } = useAdminData(`${PAY}/mine`);
    const [open, setOpen] = useState('');
    const slips = data?.data || [];
    if (!slips.length) return null;
    const slip = slips.find((s) => s._id === open);
    const rows = (title, lines) => lines.length > 0 && (
        <>
            <h3>{title}</h3>
            <dl className="fin-totals">{lines.map((l) => <div key={l.name}><dt>{l.name}</dt><dd>{amt(l.amount, slip.currency)}</dd></div>)}</dl>
        </>
    );

    return (
        <section className="adm-card">
            <h2 className="fin-noprint">My payslips</h2>
            <div className="adm-filters fin-noprint">
                <select aria-label="Payslip month" value={open} onChange={(e) => setOpen(e.target.value)}>
                    <option value="">Choose a month…</option>
                    {slips.map((s) => <option key={s._id} value={s._id}>{s.month}</option>)}
                </select>
                {slip && <button type="button" className="adm-btn" onClick={() => { document.body.classList.add('print-payslip'); window.print(); document.body.classList.remove('print-payslip'); }}>Print or save as PDF</button>}
            </div>
            {slip && (
                <div className="pay-slip">
                    <p><strong>Payslip {slip.month}</strong> · {name} ({code}) · {slip.days} of {slip.of} days paid</p>
                    {rows('Earnings', slip.earnings)}
                    {rows('Deductions', slip.deductions)}
                    {slip.reimbursements?.length > 0 && rows('Expense claims paid with salary', slip.reimbursements)}
                    <p className="fin-grand">Net pay: {amt(slip.net, slip.currency)}</p>
                </div>
            )}
        </section>
    );
};

export default Payslips;
