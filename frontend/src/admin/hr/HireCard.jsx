import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminData } from '../useAdminData';
import { adminRequest } from '../session';
import { ErrorNote, Field } from '../AdminUi';
import { HR } from './shared';

// On a hired application.
const HireCard = ({ applicationId }) => {
    const navigate = useNavigate();
    const branches = useAdminData(`${HR}/meta`).data?.data?.branches || [];
    const [branch, setBranch] = useState('');
    const [error, setError] = useState('');

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const res = await adminRequest(`${HR}/employees/from-application/${applicationId}`, { body: { branch: branch || branches[0]?._id } });
            navigate(`/admin/hr/employees/${res.data._id}`);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <form className="adm-card adm-form" onSubmit={submit}>
            <h2>Employee record</h2>
            <p className="adm-muted">Creates it from this application, or opens it if it already exists.</p>
            <Field label="Branch">
                <select value={branch} onChange={(e) => setBranch(e.target.value)}>
                    {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
            </Field>
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Open employee record</button></div>
        </form>
    );
};

export default HireCard;
