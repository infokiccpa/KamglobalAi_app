import { useState } from 'react';
import { KeyRound, Loader } from 'lucide-react';
import { adminRequest, saveSession, useSession, roleLabel } from './session';
import { PageTitle, ErrorNote, Field } from './AdminUi';
import TwoFactor from './TwoFactor';
import ProfileDetails from './ProfileDetails';

const AccountAdmin = ({ user }) => {
    const session = useSession();
    const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setError('');
        setDone(false);
        if (form.newPassword !== form.confirm) {
            setError('The new passwords do not match.');
            return;
        }
        setBusy(true);
        try {
            const res = await adminRequest('/api/auth/password', {
                method: 'PUT',
                body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
            });
            saveSession({ ...session, token: res.token });
            setForm({ currentPassword: '', newPassword: '', confirm: '' });
            setDone(true);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <PageTitle title="My profile" sub="Your details and sign-in security." />
            {user.mustEnableTwoFactor && <p className="adm-error" role="alert">Your access includes money or personal records, so two-step sign-in is required. Turn it on to use the rest of the panel.</p>}
            <ProfileDetails user={user} role={roleLabel(user)} />
            <div className="adm-security">
            <TwoFactor user={user} />
            <form className="adm-card adm-form adm-narrow" onSubmit={submit}>
                <h2>Change password</h2>
                <Field label="Current password">
                    <input type="password" required autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} />
                </Field>
                <Field label="New password" hint="At least 10 characters, with letters and numbers. Other devices are signed out.">
                    <input type="password" required minLength={10} autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} />
                </Field>
                <Field label="Confirm new password">
                    <input type="password" required minLength={10} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
                </Field>
                <ErrorNote>{error}</ErrorNote>
                {done && <p className="adm-success" role="status">Password updated.</p>}
                <div className="adm-form-actions">
                    <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
                        {busy ? <Loader size={16} className="adm-spin" aria-hidden="true" /> : <KeyRound size={16} aria-hidden="true" />} Update password
                    </button>
                </div>
            </form>
            </div>
        </>
    );
};

export default AccountAdmin;
