import { useState } from 'react';
import { Link, useParams } from './router';
import { ArrowLeft, Download, Mail, Phone, Send, Loader } from 'lucide-react';
import { useAdminData } from './useAdminData';
import { adminRequest, can, canEdit, downloadFile } from './session';
import HireCard from './hr/HireCard';
import EmailBox from './core/EmailBox';
import OfferCard from './recruit/OfferCard';
import TalentCard from './recruit/TalentCard';
import AnalysisCard from './recruit/AnalysisCard';
import { PageTitle, Spinner, ErrorNote, Badge, Field } from './AdminUi';
import { APP_STATUSES, INTERVIEW_MODES, INTERVIEW_OUTCOMES, INTERVIEW_ROUNDS, appStatusLabel, sourceLabel, boardLabel, feedbackLine, formatDate, serviceLineLabel } from './format';

const BLANK_MEETING = { round: 'screening', scheduledAt: '', mode: 'video', interviewer: '', notes: '', panel: [], meetingLink: '' };
const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

const ApplicationDetail = ({ user }) => {
    const { id } = useParams();
    const { data, error, loading, reload } = useAdminData(`/api/admin/applications/${id}`);
    const [note, setNote] = useState('');
    const [meeting, setMeeting] = useState(BLANK_MEETING);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const editable = canEdit(user);
    const panelUsers = useAdminData(editable ? '/api/admin/applications/panel-users' : null).data?.data || [];
    const [moving, setMoving] = useState({ id: '', at: '' });
    const a = data?.data;

    const update = async (body) => {
        setBusy(true);
        setActionError('');
        try {
            await adminRequest(`/api/admin/applications/${id}`, { method: 'PATCH', body });
            setNote('');
            if (body.interview) setMeeting(BLANK_MEETING);
            setMoving({ id: '', at: '' });
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const downloadDoc = async (kind, name) => {
        setActionError('');
        try {
            await downloadFile(`/api/admin/applications/${id}/files/${kind}`, name || kind);
        } catch (err) {
            setActionError(err.message);
        }
    };

    if (loading) return <Spinner />;
    if (!a) return <ErrorNote>{error || 'Application not found'}</ErrorNote>;

    const documents = [
        a.hasResume && ['resume', 'Résumé', a.resumeName],
        a.hasDegree && ['degree', 'Qualification certificate', a.degreeName],
        a.hasMasters && ['masters', "Master's certificate", a.mastersName],
        a.hasEngineering && ['engineering', 'Engineering certificate', a.engineeringName],
        a.hasSalarySlip && ['salary', 'Salary slip', a.salarySlipName],
    ].filter(Boolean);

    const details = [
        ['Application ID', a.applicationRef],
        ['Source', sourceLabel(a.source)],
        ['Email', a.email && <a href={`mailto:${a.email}`}>{a.email}</a>],
        ['Phone', a.phone && <a href={`tel:${(a.countryCode || '') + a.phone}`}>{a.countryCode} {a.phone}</a>],
        ['Location', [a.city, a.state, a.country].filter(Boolean).join(', ') || a.location],
        ['Gender', a.gender],
        ['Date of birth', a.dateOfBirth && formatDate(a.dateOfBirth)],
        ['Candidate type', a.candidateType],
        ['Qualification', a.qualification],
        ['Field of study', a.fieldOfStudy],
        ['Specialization', a.specialization],
        ['Experience', a.experience],
        ['Current or last company', a.currentCompany],
        ['Expected pay', a.expectedCtc],
        ['Notice period', a.noticePeriod],
        ['LinkedIn', safeUrl(a.linkedinUrl) && <a href={a.linkedinUrl} target="_blank" rel="noopener noreferrer">{a.linkedinUrl}</a>],
        ['GitHub', safeUrl(a.githubUrl) && <a href={a.githubUrl} target="_blank" rel="noopener noreferrer">{a.githubUrl}</a>],
        ['Portfolio', safeUrl(a.portfolioUrl) && <a href={a.portfolioUrl} target="_blank" rel="noopener noreferrer">{a.portfolioUrl}</a>],
        ['Board', boardLabel(a.board)],
        ['Job posting', a.job && <Link to={`/admin/jobs/${a.job._id}`}>{a.job.title} ({a.job.location})</Link>],
        ['Service line', a.job?.serviceLine && serviceLineLabel(a.job.serviceLine)],
        ['Applied', formatDate(a.appliedAt, true)],
    ].filter(([, v]) => v);

    return (
        <>
            <p className="adm-back"><Link to="/admin/applications"><ArrowLeft size={16} aria-hidden="true" /> All applications</Link></p>
            <PageTitle
                title={[a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ')}
                sub={[a.applicationRef, a.position].filter(Boolean).join(' · ')}
                actions={
                    <>
                        {a.email && <a className="adm-btn adm-btn--ghost" href={`mailto:${a.email}`}><Mail size={16} aria-hidden="true" /> Email</a>}
                        {a.phone && <a className="adm-btn adm-btn--ghost" href={`tel:${(a.countryCode || '') + a.phone}`}><Phone size={16} aria-hidden="true" /> Call</a>}
                    </>
                }
            />
            <ErrorNote>{actionError}</ErrorNote>
            {data.others?.length > 0 && (
                <section className="adm-card">
                    <h2>Also applied before</h2>
                    <ul>
                        {data.others.map((o) => (
                            <li key={o._id}><Link to={`/admin/applications/${o._id}`}>{o.position}</Link>: {appStatusLabel(o.status)}, {formatDate(o.appliedAt)}</li>
                        ))}
                    </ul>
                </section>
            )}
            <div className="adm-split">
                <section className="adm-card">
                    <h2>Candidate details</h2>
                    <dl className="adm-dl">
                        {details.map(([k, v]) => (
                            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                        ))}
                    </dl>
                    {documents.length > 0 && (
                        <>
                            <h3>Documents</h3>
                            <div className="adm-status-btns">
                                {documents.map(([kind, label, name]) => (
                                    <button key={kind} type="button" onClick={() => downloadDoc(kind, name)}>
                                        <Download size={14} aria-hidden="true" /> {label}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                    {a.answers?.length > 0 && (
                        <>
                            <h3>Screening questions</h3>
                            <dl className="adm-dl adm-dl--plain">
                                {a.answers.map((q) => (
                                    <div key={q.question}><dt>{q.question}</dt><dd>{q.answer || '—'} {q.flagged && <Badge value="pending" label="Not the expected answer" />}</dd></div>
                                ))}
                            </dl>
                        </>
                    )}
                    {a.message && (
                        <>
                            <h3>Cover note</h3>
                            <p className="adm-pre">{a.message}</p>
                        </>
                    )}
                </section>
                {a.status === 'hired' && can(user, 'hrm', 'write') && <HireCard applicationId={a._id} />}
                <AnalysisCard key={`ai-${id}`} application={a} editable={editable} onDone={reload} />
                {editable && <TalentCard key={`talent-${id}`} application={a} busy={busy} onSave={update} />}
                {editable && <OfferCard key={`offer-${id}`} application={a} onChange={reload} />}
                {editable && <EmailBox key={id} type="application" id={id} onSent={reload} />}
                <section className="adm-card">
                    <h2>Status</h2>
                    <p><Badge value={a.status} label={appStatusLabel(a.status)} /></p>
                    {editable && (
                        <div className="adm-status-btns" role="group" aria-label="Change status">
                            {APP_STATUSES.map((s) => (
                                <button
                                    key={s.value}
                                    type="button"
                                    aria-pressed={a.status === s.value}
                                    disabled={busy || a.status === s.value}
                                    onClick={() => update({ status: s.value })}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    )}
                    <h2>Interview schedule</h2>
                    {editable && (
                        <form
                            className="adm-note-form"
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (!meeting.scheduledAt) return;
                                update({ interview: { ...meeting, scheduledAt: new Date(meeting.scheduledAt).toISOString() } });
                            }}
                        >
                            <div className="adm-grid">
                                <Field label="Round">
                                    <select value={meeting.round} onChange={(e) => setMeeting((m) => ({ ...m, round: e.target.value }))}>
                                        {INTERVIEW_ROUNDS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                                    </select>
                                </Field>
                                <Field label="Date and time">
                                    <input type="datetime-local" required value={meeting.scheduledAt} onChange={(e) => setMeeting((m) => ({ ...m, scheduledAt: e.target.value }))} />
                                </Field>
                                <Field label="How">
                                    <select value={meeting.mode} onChange={(e) => setMeeting((m) => ({ ...m, mode: e.target.value }))}>
                                        {INTERVIEW_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                                    </select>
                                </Field>
                                <Field label="Meeting link" hint="Paste a Teams or Meet link."><input type="url" maxLength={500} value={meeting.meetingLink} onChange={(e) => setMeeting((m) => ({ ...m, meetingLink: e.target.value }))} placeholder="https://" /></Field>
                                <Field label="Interviewers" hint="Hold Ctrl to choose more than one. Each gives feedback under My interviews.">
                                    <select multiple size={4} value={meeting.panel} onChange={(e) => setMeeting((m) => ({ ...m, panel: [...e.target.selectedOptions].map((o) => o.value) }))}>
                                        {panelUsers.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
                                    </select>
                                </Field>
                            </div>
                            <label className="sr-only" htmlFor="adm-interview-note">Interview note</label>
                            <textarea id="adm-interview-note" rows={2} maxLength={1000} value={meeting.notes} onChange={(e) => setMeeting((m) => ({ ...m, notes: e.target.value }))} placeholder="What this round covers" />
                            <button type="submit" className="adm-btn" disabled={busy || !meeting.scheduledAt}>Schedule</button>
                        </form>
                    )}
                    {a.interviews?.length ? (
                        <ul className="adm-interviews">
                            {[...a.interviews].reverse().map((item) => (
                                <li key={item._id}>
                                    <strong>{INTERVIEW_ROUNDS.find((r) => r.value === item.round)?.label || item.round}</strong>
                                    <span>{formatDate(item.scheduledAt, true)} · {INTERVIEW_MODES.find((m) => m.value === item.mode)?.label || item.mode}{item.interviewer ? ` · ${item.interviewer}` : ''}</span>
                                    {item.notes && <p>{item.notes}</p>}
                                    {item.meetingLink && <p><a href={item.meetingLink} target="_blank" rel="noopener noreferrer">Meeting link</a></p>}
                                    {item.feedback?.map((f) => <p key={f._id}>{feedbackLine(f)} {f.comments}</p>)}
                                    {editable && item.outcome === 'scheduled' && (moving.id === item._id ? (
                                        <span>
                                            <input type="datetime-local" aria-label="New date and time" value={moving.at} onChange={(e) => setMoving({ id: item._id, at: e.target.value })} />{' '}
                                            <button type="button" className="adm-link" disabled={busy || !moving.at} onClick={() => update({ interviewUpdate: { id: item._id, scheduledAt: new Date(moving.at).toISOString() } })}>Save new time</button>
                                        </span>
                                    ) : <button type="button" className="adm-link" onClick={() => setMoving({ id: item._id, at: '' })}>Change time</button>)}
                                    {editable ? (
                                        <select
                                            aria-label="Interview outcome"
                                            value={item.outcome}
                                            disabled={busy}
                                            onChange={(e) => update({ interviewUpdate: { id: item._id, outcome: e.target.value } })}
                                        >
                                            {INTERVIEW_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                        </select>
                                    ) : <small>{INTERVIEW_OUTCOMES.find((o) => o.value === item.outcome)?.label}</small>}
                                </li>
                            ))}
                        </ul>
                    ) : <p className="adm-muted">No interviews scheduled.</p>}
                    {a.stageHistory?.length > 1 && (
                        <p className="adm-muted">Stages: {a.stageHistory.map((h) => `${appStatusLabel(h.status)} (${formatDate(h.at)})`).join(' → ')}</p>
                    )}
                    <h2>Notes &amp; history</h2>
                    {editable && (
                        <form className="adm-note-form" onSubmit={(e) => { e.preventDefault(); if (note.trim()) update({ note }); }}>
                            <label className="sr-only" htmlFor="adm-note">Add a note</label>
                            <textarea id="adm-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Interview feedback, next steps…" />
                            <button type="submit" className="adm-btn" disabled={busy || !note.trim()}>
                                {busy ? <Loader size={16} className="adm-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} Add note
                            </button>
                        </form>
                    )}
                    {a.notes?.length ? (
                        <ol className="adm-notes">
                            {[...a.notes].reverse().map((n) => (
                                <li key={n._id}>
                                    <p>{n.text}</p>
                                    <small>{n.byName || 'Team'} · {formatDate(n.at, true)}</small>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="adm-muted">No notes yet.</p>}
                </section>
            </div>
        </>
    );
};

export default ApplicationDetail;
