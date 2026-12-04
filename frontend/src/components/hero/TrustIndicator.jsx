/** Reusable compact trust indicator item with a Lucide icon. */
const TrustIndicator = ({ icon: Icon, label }) => (
    <li className="hx-trust-item">
        <span className="hx-trust-icon" aria-hidden="true">
            <Icon size={16} strokeWidth={2} />
        </span>
        <span className="hx-trust-text">{label}</span>
    </li>
);

export default TrustIndicator;

