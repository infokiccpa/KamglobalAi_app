import { useState } from 'react';
import { adminRequest } from '../session';
import { ErrorNote } from '../AdminUi';
import { HR, showDay } from './shared';

const Checklist = ({ employeeId, steps, onChanged }) => {
    const [text, setText] = useState('');
    const [error, setError] = useState('');
    const done = steps.filter((s) => s.done).length;

    const send = async (body) => {
        setError('');
        try {
            await adminRequest(`${HR}/employees/${employeeId}/checklist`, { body });
            onChanged();
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        }
    };

    const add = async (e) => {
        e.preventDefault();
        if (await send({ text })) setText('');
    };

    return (
        <form className="adm-card adm-form" onSubmit={add}>
            <h2>Onboarding checklist{steps.length > 0 && ` (${done} of ${steps.length})`}</h2>
            {steps.length === 0 && <p className="adm-muted">No steps yet.</p>}
            <ul className="hr-steps">
                {steps.map((s) => (
                    <li key={s._id}>
                        <label className="crm-check">
                            <input type="checkbox" checked={s.done} onChange={(e) => send({ item: s._id, done: e.target.checked })} /> {s.text}
                        </label>
                        {s.done && <span className="adm-muted">{s.doneBy}, {showDay(s.doneOn)}</span>}
                        <button type="button" aria-label={`Remove step ${s.text}`} onClick={() => window.confirm(`Remove “${s.text}”?`) && send({ item: s._id, remove: true })}>Remove</button>
                    </li>
                ))}
            </ul>
            <div className="hr-step-add">
                <input aria-label="New step" placeholder="Add a step" required maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
                <button type="submit" className="adm-btn">Add</button>
            </div>
            <ErrorNote>{error}</ErrorNote>
        </form>
    );
};

export default Checklist;
