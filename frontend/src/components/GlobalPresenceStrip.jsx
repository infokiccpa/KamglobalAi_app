import { ArrowRight } from 'lucide-react';
import Flag from './Flag';
import { networkCountries } from '../data/countries';
import './GlobalPresenceStrip.css';

const HUB_PRIORITY = ['KW', 'IN', 'PH'];

const coreHubs = HUB_PRIORITY
    .map((code) => networkCountries.find((c) => c.code === code))
    .filter(Boolean);

const partnerMarkets = networkCountries.filter((c) => c.type === 'partner');

/** Below-hero trust and verified global network strip. */
const GlobalPresenceStrip = () => (
    <section className="gps" aria-labelledby="gps-heading">
        <div className="container gps-inner">
            <div className="gps-head">
                <div className="gps-title-wrap">
                    <span className="gps-kicker">Global Presence</span>
                    <h2 id="gps-heading" className="gps-title">
                        Connected Across Markets. Delivering Worldwide.
                    </h2>
                </div>
                <a href="#global-presence" className="gps-cta">
                    <span>Explore Our Global Network</span>
                    <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </a>
            </div>

            <div className="gps-markets">
                <div className="gps-group gps-group--hubs">
                    <span className="gps-group-label">Core Backing &amp; Delivery</span>
                    <ul className="gps-list">
                        {coreHubs.map((country) => (
                            <li key={country.code} className="gps-chip gps-chip--hub">
                                <Flag code={country.code} />
                                <span className="gps-chip-body">
                                    <strong>{country.name}</strong>
                                    <small>{country.role}</small>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="gps-group gps-group--partners">
                    <span className="gps-group-label">Partner &amp; Service Markets</span>
                    <ul className="gps-list">
                        {partnerMarkets.map((country) => (
                            <li key={country.code} className="gps-chip gps-chip--partner" title={country.role}>
                                <Flag code={country.code} />
                                <strong>{country.name}</strong>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    </section>
);

export default GlobalPresenceStrip;

