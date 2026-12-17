import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { Spinner, ErrorNote, Field } from '../AdminUi';
import { HR } from './shared';

const LetterView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data, error } = useAdminData(`${HR}/letters/${id}`);
    const [text, setText] = useState(null);
    const [problem, setProblem] = useState('');
    const letter = data?.data;
    if (!letter) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
    const body = text ?? letter.text;
    const act = async (payload) => {
        setProblem('');
        try {
            await adminRequest(`${HR}/letters/${id}/issue`, { method: 'POST', body: payload });
            navigate('/admin/hr/letters');
        } catch (err) {
            setProblem(err.message);
        }
    };
    const draft = letter.status === 'requested';

    return (
        <>
            <div className="fin-noprint">
                <p><Link to="/admin/hr/letters">← Letters</Link></p>
                <div className="adm-card adm-form">
                    <h2>{letter.title} · {letter.employeeName}</h2>
                    <ErrorNote>{problem}</ErrorNote>
                    {draft ? (
                        <>
                            <p className="adm-muted">The wording is a starting point: have it checked by your HR or legal adviser. Fill any blank line (__________) by hand before issuing. Once issued, the employee can open and print it.</p>
                            <Field label="Letter text" full><textarea rows={16} value={body} onChange={(e) => setText(e.target.value)} /></Field>
                            <div className="adm-form-actions">
                                <button type="button" className="adm-btn adm-btn--primary" onClick={() => act({ text: body })}>Issue letter</button>
                                <button type="button" className="adm-btn" onClick={() => { const note = window.prompt('Why is this declined? (the employee sees it)'); if (note !== null) act({ decline: true, note }); }}>Decline</button>
                            </div>
                        </>
                    ) : (
                        <>
                            <p className="adm-muted">Reference {letter.reference}, issued {letter.issuedOn}.</p>
                            <div className="adm-form-actions"><button type="button" className="adm-btn adm-btn--primary" onClick={() => window.print()}>Print or save as PDF</button></div>
                        </>
                    )}
                </div>
            </div>
            <article className="adm-card fin-sheet hr-letter">
                <p>{body}</p>
                {!draft && <p className="adm-muted">Ref: {letter.reference}</p>}
            </article>
        </>
    );
};

export default LetterView;
