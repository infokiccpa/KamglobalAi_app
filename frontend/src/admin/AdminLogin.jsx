import { useLogo } from '../lib/siteContent';
import { useState } from 'react';
import { Link } from './router';
import { LogIn, Loader, Eye, EyeOff } from 'lucide-react';
import { request } from '../lib/api';
import { saveSession } from './session';
import { ErrorNote } from './AdminUi';

const AdminLogin = () => {
    const logo = useLogo();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [askCode, setAskCode] = useState(false);
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [show, setShow] = useState(false);
    // 'signin', 'forgot' (ask for a link) or 'reset' (opened from the emailed link).
    const [token] = useState(() => new URLSearchParams(window.location.search).get('reset') || '');
    const [mode, setMode] = useState(token ? 'reset' : 'signin');
    const [notice, setNotice] = useState('');

    const go = (next, message = '') => {
        setMode(next);
        setError('');
        setPassword('');
        setNotice(message);
    };

    const recover = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            if (mode === 'forgot') {
                const res = await request('/api/auth/forgot', { body: { email } });
                go('forgot', res.message);
            } else {
                await request('/api/auth/reset', { body: { token, password } });
                // The used link is taken out of the address bar and history.
                window.history.replaceState(null, '', '/admin');
                go('signin', 'Password changed. Sign in with the new one.');
            }
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            const res = await request('/api/auth/login', { body: { email, password, ...(askCode && { code }) } });
            if (res.twoFactor) {
                setAskCode(true);
                setBusy(false);
                return;
            }
            saveSession({ token: res.token, user: res.user });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <main className="adm-login">
            {mode !== 'signin' ? (
            <form className="adm-login-card" onSubmit={recover}>
                <img src={logo} alt="Kam Global" width="558" height="320" />
                <h1>{mode === 'forgot' ? 'Forgot password' : 'Set a new password'}</h1>
                <p>{mode === 'forgot' ? 'We email a link that lets you set a new one.' : 'At least 10 characters, with letters and numbers.'}</p>
                {mode === 'forgot' ? (
                    <label className="adm-field">
                        <span className="adm-field-label">Email</span>
                        <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </label>
                ) : (
                    <label className="adm-field">
                        <span className="adm-field-label">New password</span>
                        <input type="password" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
                    </label>
                )}
                {notice && <p className="adm-success" role="status">{notice}</p>}
                <ErrorNote>{error}</ErrorNote>
                <button type="submit" className="adm-btn adm-btn--primary adm-btn--block" disabled={busy}>{mode === 'forgot' ? 'Send the link' : 'Change password'}</button>
                <button type="button" className="adm-btn adm-btn--block" onClick={() => go('signin')}>Back to sign in</button>
            </form>
            ) : (
            <form className="adm-login-card" onSubmit={submit}>
                <img src={logo} alt="Kam Global" width="558" height="320" />
                <h1>Admin sign in</h1>
                <p>CRM, HR, payroll, finance and the website, in one place.</p>
                {askCode ? (
                    <label className="adm-field">
                        <span className="adm-field-label">Code from your authenticator app, or a recovery code</span>
                        <input required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} />
                    </label>
                ) : (
                    <>
                        <label className="adm-field">
                            <span className="adm-field-label">Email</span>
                            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
                        </label>
                        <div className="adm-field">
                            <label className="adm-field-label" htmlFor="adm-password">Password</label>
                            <span className="adm-password">
                                <input id="adm-password" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                                <button type="button" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow((v) => !v)}>
                                    {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                                </button>
                            </span>
                        </div>
                    </>
                )}
                {notice && <p className="adm-success" role="status">{notice}</p>}
                <ErrorNote>{error}</ErrorNote>
                <button type="submit" className="adm-btn adm-btn--primary adm-btn--block" disabled={busy}>
                    {busy ? <Loader size={16} className="adm-spin" aria-hidden="true" /> : <LogIn size={16} aria-hidden="true" />} Sign in
                </button>
                {askCode && <button type="button" className="adm-btn adm-btn--block" onClick={() => { setAskCode(false); setCode(''); setPassword(''); setError(''); }}>Use another account</button>}
                {!askCode && <button type="button" className="adm-link" onClick={() => go('forgot')}>Forgot password?</button>}
                <p className="adm-login-foot">Need access? Ask your Super Admin to create an account for you. <Link to="/">Back to website</Link></p>
            </form>
            )}
        </main>
    );
};

export default AdminLogin;
