import { useState } from 'react';
import { ErrorNote } from '../AdminUi';

const BLANK = { name: '', designation: '', email: '', phone: '' };

// Other people at the company. Saved as a whole list on the lead.
const LeadContacts = ({ contacts = [], editable, onSave }) => {
    const [form, setForm] = useState(BLANK);
    const [error, setError] = useState('');
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const send = async (list) => {
        setError('');
        try {
            await onSave(list);
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        }
    };

    const add = async (e) => {
        e.preventDefault();
        if (await send([...contacts, form])) setForm(BLANK);
    };

    return (
        <section className="adm-card">
            <h2>More contacts</h2>
            {contacts.length === 0 && <p className="adm-muted">Only the main contact so far.</p>}
            <ul className="adm-notes">
                {contacts.map((c, i) => (
                    <li key={c._id}>
                        <p><strong>{c.name}</strong>{c.designation && ` · ${c.designation}`}</p>
                        <small>{[c.email, c.phone].filter(Boolean).join(' · ')}</small>
                        {editable && <button type="button" className="crm-link adm-danger" aria-label={`Remove ${c.name}`} onClick={() => window.confirm(`Remove ${c.name}?`) && send(contacts.filter((_, n) => n !== i))}>Remove</button>}
                    </li>
                ))}
            </ul>
            {editable && (
                <details>
                    <summary>Add a contact</summary>
                    <form className="adm-note-form crm-stack" onSubmit={add}>
                        <input aria-label="Contact name" placeholder="Name" required maxLength={120} value={form.name} onChange={set('name')} />
                        <input aria-label="Contact designation" placeholder="Designation" maxLength={200} value={form.designation} onChange={set('designation')} />
                        <input aria-label="Contact email" placeholder="Email" type="email" value={form.email} onChange={set('email')} />
                        <input aria-label="Contact phone" placeholder="Phone" type="tel" maxLength={60} value={form.phone} onChange={set('phone')} />
                        <button type="submit" className="adm-btn">Add contact</button>
                    </form>
                </details>
            )}
            <ErrorNote>{error}</ErrorNote>
        </section>
    );
};

export default LeadContacts;
