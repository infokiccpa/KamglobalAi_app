import { useState } from 'react';
import { useSend } from '../useSend';
import { useAdminData } from '../useAdminData';
import { PageTitle, Spinner, ErrorNote, Badge, Empty, Pager } from '../AdminUi';
import { formatDate } from '../format';
import { adminRequest } from '../session';
import { label } from '../crm/shared';

const EMAIL = '/api/admin/core/email';

const Log = ({ version }) => {
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState('');
    const { data, error, stale } = useAdminData(`${EMAIL}/log?page=${page}&status=${status}&v=${version}`);
    const view = data || stale;
    return (
        <section className="adm-card">
            <h2>Sent mail</h2>
            <div className="adm-filters">
                <select aria-label="Result" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                    <option value="">All</option><option value="sent">Sent</option><option value="failed">Failed</option><option value="skipped">Not sent: email not set up</option>
                </select>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : view.data.length === 0 ? <Empty title="Nothing yet" /> : (
                <>
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead><tr><th scope="col">When</th><th scope="col">To</th><th scope="col">Subject</th><th scope="col">By</th><th scope="col">Result</th></tr></thead>
                            <tbody>
                                {view.data.map((m) => (
                                    <tr key={m._id}>
                                        <td>{formatDate(m.createdAt, true)}</td><td>{m.to}</td><td>{m.subject}</td><td>{m.byName || 'System'}</td>
                                        <td><Badge value={m.status === 'sent' ? 'active' : 'closed'} label={label(m.status)} />{m.error && <span className="adm-sub">{m.error}</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pager page={view.page} pages={view.pages} onChange={setPage} />
                </>
            )}
        </section>
    );
};

const EmailAdmin = () => {
    const { res, error, send } = useSend(`${EMAIL}/settings`);
    const [tested, setTested] = useState('');
    const [version, setVersion] = useState(0);
    const view = res?.data;
    const [ran, setRan] = useState('');
    const [runError, setRunError] = useState('');
    const remind = async () => {
        setRan('');
        setRunError('');
        try {
            await adminRequest('/api/admin/core/reminders', { method: 'POST' });
            setRan('Done. Anything that was due has been sent.');
        } catch (err) {
            setRunError(err.message);
        }
        setVersion((v) => v + 1);
    };
    const test = async () => {
        setTested('');
        const done = await send(`${EMAIL}/test`);
        if (done) setTested(`Test email sent to ${done.data.to}.`);
        setVersion((v) => v + 1);
    };

    return (
        <>
            <PageTitle title="Email" sub="Which emails go out by themselves, and what has been sent." />
            <ErrorNote>{error}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    <section className="adm-card">
                        <h2>Mailbox</h2>
                        {view.ready
                            ? <p>Sending is set up{view.from && ` from ${view.from}`}.</p>
                            : <p className="adm-error" role="alert">Not set up: nothing is being sent. Add EMAIL_USER and EMAIL_PASS to the server’s .env file.</p>}
                        <button type="button" className="adm-btn" onClick={test}>Send me a test email</button>
                        {tested && <p className="adm-success" role="status">{tested}</p>}
                    </section>
                    <section className="adm-card">
                        <h2>Automatic emails</h2>
                        {[...new Set(view.autos.map((a) => a.group))].map((group) => (
                            <fieldset key={group} className="fin-rows">
                                <legend>{group}</legend>
                                {view.autos.filter((a) => a.group === group).map((a) => (
                                    <label key={a.key} className="crm-check">
                                        <input type="checkbox" checked={a.on} onChange={(e) => send(`${EMAIL}/settings`, { method: 'PUT', body: { autos: { [a.key]: e.target.checked } } })} /> {a.label}
                                    </label>
                                ))}
                            </fieldset>
                        ))}
                    </section>
                    <section className="adm-card">
                        <h2>Reminders</h2>
                        <p>Follow-ups, expiring documents, overdue invoices and the like are checked by themselves. You can also check now.</p>
                        <button type="button" className="adm-btn" onClick={remind}>Run reminders now</button>
                        <ErrorNote>{runError}</ErrorNote>
                        {ran && <p className="adm-success" role="status">{ran}</p>}
                    </section>
                    <Log version={version} />
                </>
            )}
        </>
    );
};

export default EmailAdmin;
