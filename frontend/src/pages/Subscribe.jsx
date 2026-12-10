import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import NewsletterSignup from '../components/NewsletterSignup';
import './Legal.css';

/** Compact company-style subscribe page — email + submit only. */
const Subscribe = () => (
    <div className="legal-container subscribe-page">
        <Helmet>
            <title>Subscribe | KAM Global AI</title>
            <meta
                name="description"
                content="Subscribe to KAM Global AI updates. Unsubscribe anytime."
            />
        </Helmet>

        <header className="legal-header">
            <h1>Subscribe</h1>
            <p>Get company updates by email. You can stop anytime.</p>
        </header>

        <section className="legal-content subscribe-card">
            <NewsletterSignup tone="light" compact={false} />
            <p className="subscribe-note">
                Already subscribed? <Link to="/unsubscribe">Manage email preferences</Link>
                {' · '}
                <Link to="/privacy#email-updates">Privacy</Link>
            </p>
        </section>
    </div>
);

export default Subscribe;
