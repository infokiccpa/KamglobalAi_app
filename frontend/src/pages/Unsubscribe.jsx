import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { COMPANY } from '../data/company';
import './Legal.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Quiet preference page — linked from emails / privacy, not the main CTA. */
const Unsubscribe = () => {
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState('idle');
    const [error, setError] = useState('');

    const submit = async (event) => {
        event.preventDefault();
        setError('');
        const trimmed = email.trim().toLowerCase();
        if (!EMAIL_RE.test(trimmed)) {
            setError('Enter a valid email.');
            return;
        }

        setStatus('sending');
        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: 'Email preferences',
                    email: trimmed,
                    enquiryType: 'Email preferences',
                    subject: 'Unsubscribe from newsletter',
                    message: 'Please remove this email from company newsletter / marketing updates.',
                    consent: true,
                    details: { request: 'unsubscribe' },
                    website: '',
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Could not submit. Try again.');
            }
            setStatus('done');
        } catch (err) {
            setStatus('idle');
            setError(err.message || 'Could not submit. Email us instead.');
        }
    };

    return (
        <div className="legal-container subscribe-page">
            <Helmet>
                <title>Email preferences | KAM Global AI</title>
                <meta name="robots" content="noindex" />
                <meta
                    name="description"
                    content="Stop newsletter and marketing emails from KAM Global AI."
                />
            </Helmet>

            <header className="legal-header">
                <h1>Email preferences</h1>
                <p>Stop newsletter updates. Service or hiring emails may still be needed.</p>
            </header>

            <section className="legal-content subscribe-card">
                {status === 'done' ? (
                    <p className="subscribe-done">
                        Request received for <strong>{email.trim().toLowerCase()}</strong>. We will remove you from
                        marketing updates. <Link to="/">Home</Link>
                    </p>
                ) : (
                    <form className="unsub-simple" onSubmit={submit} noValidate>
                        <label className="unsub-field">
                            <span>Email</span>
                            <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </label>
                        {error && <p className="unsub-error" role="alert">{error}</p>}
                        <button type="submit" className="unsub-submit" disabled={status === 'sending'}>
                            {status === 'sending' ? 'Sending…' : 'Stop updates'}
                        </button>
                    </form>
                )}
                <p className="subscribe-note">
                    Want updates instead? <Link to="/subscribe">Subscribe</Link>
                    {' · '}
                    <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
                </p>
            </section>
        </div>
    );
};

export default Unsubscribe;
