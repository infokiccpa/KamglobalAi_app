import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { adminRequest, saveSession, useSession } from './session';
import { ErrorNote, Field } from './AdminUi';

const TwoFactor = ({ user }) => {
    const session = useSession();
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [setup, setSetup] = useState(null);
    const [recovery, setRecovery] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const enabled = Boolean(user.twoFactorEnabled);

    const run = async (e, action) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const refresh = async () => {
        const res = await adminRequest('/api/auth/me');
        saveSession({ ...session, user: res.user });
    };

    const start = (e) => run(e, async () => {
        setSetup(await adminRequest('/api/auth/2fa/setup', { body: { password } }));
        setPassword('');
    });
    const confirm = (e) => run(e, async () => {
        const res = await adminRequest('/api/auth/2fa/enable', { body: { code } });
        saveSession({ ...session, token: res.token });
        setRecovery(res.recovery);
        setSetup(null);
        setCode('');
    });
    const turnOff = (e) => run(e, async () => {
        await adminRequest('/api/auth/2fa/disable', { body: { password, code } });
        setPassword('');
        setCode('');
        await refresh();
    });

    const passwordField = (
        <Field label="Your password">
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
    );
    const codeField = (label) => (
        <Field label={label}>
            <input required inputMode="numeric" autoComplete="one-time-code" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
    );

    let body;
    if (recovery) {
        body = (
            <div className="adm-form">
                <p className="adm-success" role="status">Two-step sign-in is on.</p>
                <p>Save these recovery codes somewhere safe, away from your phone. Each works once if you lose the phone. They are not shown again.</p>
                <ul className="adm-codes">{recovery.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
                <div className="adm-form-actions">
                    <button type="button" className="adm-btn adm-btn--primary" onClick={(e) => run(e, async () => { await refresh(); setRecovery(null); })}>I have saved them</button>
                </div>
            </div>
        );
    } else if (enabled) {
        body = (
            <form className="adm-form" onSubmit={turnOff}>
                <p>On. Signing in asks for a code from your authenticator app.</p>
                {passwordField}
                {codeField('Code from your app, or a recovery code')}
                <div className="adm-form-actions"><button type="submit" className="adm-btn" disabled={busy}>Turn off</button></div>
            </form>
        );
    } else if (setup) {
        body = (
            <form className="adm-form" onSubmit={confirm}>
                <p>In Google Authenticator, Microsoft Authenticator or a similar app, add an account with “Enter a setup key” and type this key:</p>
                <p className="adm-secret"><code>{setup.secret.match(/.{1,4}/g).join(' ')}</code></p>
                <p><a href={setup.url}>Open in an authenticator app on this device</a></p>
                {codeField('6-digit code the app shows now')}
                <div className="adm-form-actions">
                    <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Turn on</button>
                    <button type="button" className="adm-btn" onClick={() => { setSetup(null); setCode(''); setError(''); }}>Cancel</button>
                </div>
            </form>
        );
    } else {
        body = (
            <form className="adm-form" onSubmit={start}>
                <p>Off. Turn it on so that a stolen password is not enough to get in. Other devices are signed out.</p>
                {passwordField}
                <div className="adm-form-actions">
                    <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}><ShieldCheck size={16} aria-hidden="true" /> Set up</button>
                </div>
            </form>
        );
    }

    return (
        <section className="adm-card adm-narrow">
            <h2>Two-step sign-in</h2>
            {body}
            <ErrorNote>{error}</ErrorNote>
        </section>
    );
};

export default TwoFactor;
