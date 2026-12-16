import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { Spinner, ErrorNote, Field } from '../AdminUi';
import { HR, showDay } from './shared';

// Fills {name}-style words. Anything still missing shows as a blank line to complete by hand.
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] || '__________' : whole));

const OfferLetter = () => {
    const { id } = useParams();
    const { data, error } = useAdminData(`${HR}/employees/${id}/offer`);
    const [salary, setSalary] = useState('');
    const [text, setText] = useState(null);
    const offer = data?.data;
    if (!offer) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;

    const { values } = offer;
    const letter = text ?? fill(offer.template, {
        ...values,
        salary,
        date: showDay(values.date),
        joining_date: values.joining_date && showDay(values.joining_date),
    });

    return (
        <>
            <div className="fin-noprint">
                <p><Link to={`/admin/hr/employees/${id}`}>← {values.name}</Link></p>
                <div className="adm-card adm-form">
                    <h2>Offer letter</h2>
                    <p className="adm-muted">The salary and any changes here are not saved. Standard wording is set under HR settings.</p>
                    <Field label="Salary, as it should read" hint="For example: INR 6,00,000 per year. Enter it before editing the text below: changing it rebuilds the letter.">
                        <input value={salary} maxLength={120} onChange={(e) => { setSalary(e.target.value); setText(null); }} />
                    </Field>
                    <Field label="Letter text" full>
                        <textarea rows={14} value={letter} onChange={(e) => setText(e.target.value)} />
                    </Field>
                    <div className="adm-form-actions">
                        <button type="button" className="adm-btn adm-btn--primary" onClick={() => window.print()}>Print or save as PDF</button>
                    </div>
                </div>
            </div>
            <article className="adm-card fin-sheet hr-letter">
                <p>{letter}</p>
            </article>
        </>
    );
};

export default OfferLetter;
