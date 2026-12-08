import { Link } from 'react-router-dom';
import { ArrowRight, Building2, UserRound } from 'lucide-react';
import { contactLink } from '../../data/links';
import { Section } from './PageKit';
import '../../pages/ServicePages.css';

/**
 * Dual business vs careers CTA — used on Outsourcing and HR division pages.
 * Click navigates; hover only strengthens visual feedback.
 */
const DualAudienceCta = ({
    subject,
    enquiryType,
    businessTo,
    careerTo = '/careers',
    businessLabel = 'Request Business Solutions',
    businessHint = 'For Companies, Employers & Decision-Makers',
    careerLabel = 'Explore Career Opportunities',
    careerHint = 'For Individuals, Professionals & Job Seekers',
}) => (
    <Section
        id="who-for"
        tone="white"
        eyebrow="Choose your next step"
        title="Business enquiry or career path"
        intro="Pick the lane that matches you. Hover for a clearer read — tap or click to continue."
        align="left"
    >
        <div className="sv-dual">
            <Link
                to={businessTo || contactLink(subject, enquiryType)}
                className="sv-dual-pill sv-dual-pill--business"
            >
                <span className="sv-dual-icon" aria-hidden="true">
                    <Building2 size={18} strokeWidth={2} />
                </span>
                <span className="sv-dual-copy">
                    <strong>{businessLabel}</strong>
                    <small>{businessHint}</small>
                </span>
                <ArrowRight size={16} aria-hidden="true" className="sv-dual-arrow" />
            </Link>

            <Link to={careerTo} className="sv-dual-pill sv-dual-pill--career">
                <span className="sv-dual-icon" aria-hidden="true">
                    <UserRound size={18} strokeWidth={2} />
                </span>
                <span className="sv-dual-copy">
                    <strong>{careerLabel}</strong>
                    <small>{careerHint}</small>
                </span>
                <ArrowRight size={16} aria-hidden="true" className="sv-dual-arrow" />
            </Link>
        </div>
    </Section>
);

export default DualAudienceCta;
