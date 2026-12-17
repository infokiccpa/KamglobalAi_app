import { useAdminData } from '../useAdminData';
import { HR, showDay } from './shared';

// Birthdays and work anniversaries in the next month: names and days only.
const Celebrations = () => {
    const view = useAdminData(`${HR}/celebrations?days=30`).data?.data;
    if (!view || (!view.birthdays.length && !view.anniversaries.length)) return null;
    return (
        <section className="adm-card">
            <h2>Coming up</h2>
            <ul className="hr-celebrate">
                {view.birthdays.map((b) => <li key={`b${b.name}${b.date}`}>🎂 {b.name}: birthday on {showDay(b.date)}</li>)}
                {view.anniversaries.map((a) => <li key={`a${a.name}${a.date}`}>🎉 {a.name}: {a.years} year{a.years > 1 ? 's' : ''} with us on {showDay(a.date)}</li>)}
            </ul>
        </section>
    );
};

export default Celebrations;
