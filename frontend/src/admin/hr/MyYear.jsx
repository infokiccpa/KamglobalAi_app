import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { Spinner, ErrorNote, Field } from '../AdminUi';
import YearStatement from '../pay/YearStatement';

// The signed-in employee's own pay and tax for a tax year.
const MyYear = () => {
    const [year, setYear] = useState(() => (new Date().getUTCMonth() >= 3 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1));
    const { data, error } = useAdminData(`/api/admin/pay/mine/annual?year=${year}`);
    const view = data?.data;
    return (
        <section className="adm-card">
            <h2>My yearly pay and tax</h2>
            <div className="adm-filters fin-noprint"><Field label="Tax year starting"><input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(Number(e.target.value))} /></Field></div>
            <ErrorNote>{error}</ErrorNote>
            {!view ? (error ? null : <Spinner />) : <YearStatement view={view} />}
        </section>
    );
};

export default MyYear;
