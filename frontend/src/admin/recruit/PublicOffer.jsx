import { useLogo } from '../../lib/siteContent';
import { useEffect, useState } from 'react';
import { useParams } from '../router';
import { request } from '../../lib/api';
import { ErrorNote, Spinner } from '../AdminUi';
import { formatDate } from '../format';

// What a candidate sees from their private link. No sign-in: the link itself is the key.
const PublicOffer = () => {
    const logo = useLogo();
    const { token } = useParams();
    const url = `/api/offers/${token}`;
    const [offer, setOffer] = useState(null);
    const [error, setError] = useState('');
    const [name, setName] = useState('');
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        request(url).then((res) => setOffer(res.data)).catch((err) => setError(err.message));
    }, [url]);

    const answer = async (decision) => {
        if (name.trim().length < 2) return setError('Type your full name first');
        if (!window.confirm(decision === 'accept' ? 'Accept this offer?' : 'Decline this offer? This cannot be undone.')) return undefined;
        setBusy(true);
        setError('');
        try {
            setOffer((await request(url, { body: { decision, name, note } })).data);
        } catch (err) {
            setError(err.message);
        }
        return setBusy(false);
    };

    return (
        <main className="adm-login">
            <div className="adm-login-card adm-offer">
                <img src={logo} alt="Kam Global" width="558" height="320" />
                <ErrorNote>{error}</ErrorNote>
                {!offer ? !error && <Spinner /> : (
                    <>
                        <h1>Your offer: {offer.designation}</h1>
                        <p className="adm-pre">{offer.letter}</p>
                        {offer.status === 'sent' ? (
                            <>
                                <p>Please answer by {formatDate(offer.validUntil)}.</p>
                                <label className="adm-field"><span className="adm-field-label">Type your full name</span><input autoComplete="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></label>
                                <label className="adm-field"><span className="adm-field-label">Anything you want to tell us (optional)</span><textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
                                <button type="button" className="adm-btn adm-btn--primary adm-btn--block" disabled={busy} onClick={() => answer('accept')}>Accept the offer</button>
                                <button type="button" className="adm-btn adm-btn--block" disabled={busy} onClick={() => answer('decline')}>Decline</button>
                                <p className="adm-login-foot">Your typed name and the time are recorded. We may also ask you to sign a copy.</p>
                            </>
                        ) : offer.status === 'accepted' ? <p className="adm-success" role="status">You accepted this offer. Our team will contact you about joining.</p>
                            : offer.status === 'declined' ? <p role="status">You declined this offer. Thank you for letting us know.</p>
                                : <p role="status">This offer is being updated. Our team will send it to you again.</p>}
                    </>
                )}
            </div>
        </main>
    );
};

export default PublicOffer;
