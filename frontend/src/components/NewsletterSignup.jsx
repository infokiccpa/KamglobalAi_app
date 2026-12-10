import { useState } from 'react';
import { Link } from 'react-router-dom';
import './NewsletterSignup.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Compact company-style newsletter signup: email + submit.
 * Posts as a contact enquiry so staff can add the address to the mailing list.
 */
const NewsletterSignup = ({ tone = 'dark', compact = true }) => {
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
                    name: 'Newsletter',
                    email: trimmed,
                    enquiryType: 'Newsletter',
                    subject: 'Newsletter subscribe',
                    message: 'Please add this email to company updates / newsletter.',
                    consent: true,
                    details: { request: 'subscribe', source: compact ? 'footer' : 'subscribe-page' },
                    website: '',
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Could not subscribe. Try again.');
            }
            setStatus('done');
            setEmail('');
        } catch (err) {
            setStatus('idle');
            setError(err.message || 'Could not subscribe. Try again.');
        }
    };

    return (
        <div className={`nl-signup nl-signup--${tone}${compact ? ' nl-signup--compact' : ''}`}>
            <p className="nl-signup-title">Stay updated</p>
            <p className="nl-signup-text">
                Company news and useful updates. Unsubscribe anytime.
            </p>

            {status === 'done' ? (
                <p className="nl-signup-done" role="status">
                    Thanks — you&apos;re on the list.
                </p>
            ) : (
                <form className="nl-signup-form" onSubmit={submit} noValidate>
                    <label className="sr-only" htmlFor={`nl-email-${tone}-${compact ? 'c' : 'f'}`}>
                        Email
                    </label>
                    <input
                        id={`nl-email-${tone}-${compact ? 'c' : 'f'}`}
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={status === 'sending'}
                        required
                    />
                    <button type="submit" disabled={status === 'sending'}>
                        {status === 'sending' ? '…' : 'Subscribe'}
                    </button>
                </form>
            )}

            {error && (
                <p className="nl-signup-error" role="alert">
                    {error}
                </p>
            )}

            <p className="nl-signup-legal">
                By subscribing you agree to our <Link to="/privacy">Privacy</Link>.{' '}
                <Link to="/unsubscribe">Unsubscribe</Link>
            </p>
        </div>
    );
};

export default NewsletterSignup;
