import { useMemo, useState } from 'react';
import { Link } from '../router';
import { Printer, Search, Check, X } from 'lucide-react';
import { PageTitle } from '../AdminUi';
import { can, roleLabel, isSuperAdmin } from '../session';
import { ACTIONS, WEBSITE_AREAS, ROLE_TABLE, START, FLOWS, FAQ, GUIDE, MORE } from './content';
import './guide.css';

const idOf = (to) => `g${to.replace('/admin', '').replace(/\W+/g, '-').replace(/-$/, '') || '-home'}`;
const plain = (...parts) => parts.flat().filter(Boolean).join(' ').toLowerCase();
const SCOPE = { own: 'only their own records', team: 'their own and their team’s records', branch: 'their branch', all: 'all records' };
const MODULE_KEYS = { crm: 'crm', hrm: 'hrm', fin: 'fin', pay: 'pay', audit: 'audit' };

// What this sign-in can do, read from the user record the server sent.
const Access = ({ user }) => (
    <section className="adm-card" id="access">
        <h2>Your access</h2>
        <p>You are signed in as <strong>{user.name}</strong>, role <strong>{roleLabel(user)}</strong>. This list comes from your own account, so it is always current.</p>
        <div className="adm-table-wrap">
            <table className="adm-table">
                <thead><tr><th scope="col">Area</th><th scope="col">What you can do</th></tr></thead>
                <tbody>
                    {Object.entries(MODULE_KEYS).map(([key]) => {
                        const held = user[key] || [];
                        const info = ACTIONS[key];
                        return (
                            <tr key={key}>
                                <td><strong>{info.name}</strong>{key === 'crm' && held.length > 0 && <span className="adm-sub">Sees {SCOPE[user.crmScope] || 'own records'}</span>}</td>
                                <td>
                                    {held.length === 0 ? <span className="adm-muted"><X size={14} aria-hidden="true" /> No access</span> : (
                                        <ul className="guide-list">
                                            {Object.keys(info).filter((a) => a !== 'name' && held.includes(a)).map((a) => <li key={a}><Check size={14} aria-hidden="true" /> <strong>{a}</strong>: {info[a]}</li>)}
                                        </ul>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                    <tr>
                        <td><strong>Website</strong></td>
                        <td>
                            <ul className="guide-list">
                                {WEBSITE_AREAS.map(([area, label]) => (
                                    <li key={area}>{can(user, area, 'write') ? <><Check size={14} aria-hidden="true" /> <strong>{label}</strong>: read and change</> : can(user, area) ? <><Check size={14} aria-hidden="true" /> <strong>{label}</strong>: read only</> : <span className="adm-muted"><X size={14} aria-hidden="true" /> {label}: no access</span>}</li>
                                ))}
                            </ul>
                        </td>
                    </tr>
                    <tr>
                        <td><strong>Self service</strong></td>
                        <td>{user.employee ? <><Check size={14} aria-hidden="true" /> Your login is linked to an employee record, so My HR, payslips, leave, claims and the other My work pages are yours.</> : <span className="adm-muted"><X size={14} aria-hidden="true" /> Your login is not linked to an employee record. Ask HR if you need My HR.</span>}</td>
                    </tr>
                    <tr>
                        <td><strong>Administration</strong></td>
                        <td>{isSuperAdmin(user) ? <><Check size={14} aria-hidden="true" /> Users & access, Branches, Email and the CRM settings (Super Admin).</> : <span className="adm-muted"><X size={14} aria-hidden="true" /> Users, branches, email and CRM settings are for the Super Admin.</span>}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </section>
);

const Entry = ({ item, entry, open, extras }) => {
    const Icon = item.icon;
    return (
        <article className="adm-card guide-entry" id={idOf(item.to)}>
            <h3>{Icon && <Icon size={18} aria-hidden="true" />} {item.label}</h3>
            <p>{entry.what}</p>
            <h4>How to use it</h4>
            <ol>{entry.how.map((s) => <li key={s}>{s}</li>)}</ol>
            {entry.tips?.map((t) => <p key={t} className="adm-sub">Tip: {t}</p>)}
            {extras.map((m) => (
                <div key={m.title} className="guide-more">
                    <h4>{m.title}</h4>
                    <p>{m.what}</p>
                    <ul>{m.how.map((s) => <li key={s}>{s}</li>)}</ul>
                </div>
            ))}
            <p className="guide-who"><strong>Who can use it:</strong> {entry.who}</p>
            <p className="guide-open">
                {open ? <Link className="adm-btn" to={item.to}>Open {item.label}</Link> : <span className="adm-badge adm-badge--pending">Not available to your role</span>}
            </p>
        </article>
    );
};

// The user manual. Every sidebar page is listed, each with how to use it and who may.
const UserGuide = ({ user, nav, allowed }) => {
    const [term, setTerm] = useState('');
    const [everything, setEverything] = useState(false);
    const check = allowed(user, false);
    const q = term.trim().toLowerCase();

    const groups = useMemo(() => nav.map((g) => ({
        label: g.label,
        icon: g.icon,
        items: (g.items || [g]).filter((n) => GUIDE[n.to]).map((n) => ({ ...n, open: check(n) })),
    })).map((g) => ({
        ...g,
        items: g.items.filter((n) => (everything || n.open) && (!q || plain(n.label, GUIDE[n.to].what, GUIDE[n.to].how, GUIDE[n.to].who, MORE.filter((m) => m.parent === n.to).map((m) => [m.title, m.what, m.how])).includes(q))),
    })).filter((g) => g.items.length),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nav, user, everything, q]);

    const shown = (list) => (!q ? list : list.filter((x) => plain(x).includes(q)));
    const start = START.filter((s) => !q || plain(s.title, s.steps).includes(q));
    const flows = FLOWS.filter(([t, s]) => !q || plain(t, s).includes(q));
    const faq = FAQ.filter((f) => !q || plain(f).includes(q));
    const roles = ROLE_TABLE.filter((r) => !q || plain(r).includes(q));
    const none = !q ? false : !groups.length && !start.length && !flows.length && !faq.length && !roles.length;

    return (
        <div className="guide">
            <PageTitle
                title="User guide"
                sub="How to use every part of the system, and who can use it."
                actions={<button type="button" className="adm-btn" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print</button>}
            />
            <div className="adm-filters guide-tools">
                <label className="adm-search">
                    <Search size={16} aria-hidden="true" />
                    <span className="sr-only">Search the guide</span>
                    <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search the guide, e.g. leave, invoice, payroll" />
                </label>
                <div className="adm-status-btns" role="group" aria-label="Which pages to show">
                    <button type="button" aria-pressed={!everything} onClick={() => setEverything(false)}>Only what I can open</button>
                    <button type="button" aria-pressed={everything} onClick={() => setEverything(true)}>Everything</button>
                </div>
            </div>
            <div className="guide-layout">
                <nav className="guide-toc adm-card" aria-label="Guide contents">
                    <a href="#access">Your access</a>
                    <a href="#start">Getting started</a>
                    <a href="#flows">How the parts connect</a>
                    {groups.map((g) => (
                        <div key={g.label}>
                            <a href={`#group-${g.label.replace(/\W+/g, '-').toLowerCase()}`} className="guide-toc-group">{g.label}</a>
                            {g.items.map((n) => <a key={n.to} href={`#${idOf(n.to)}`}>{n.label}</a>)}
                        </div>
                    ))}
                    <a href="#roles">Roles at a glance</a>
                    <a href="#faq">Questions</a>
                </nav>
                <div className="guide-body">
                    {!q && <Access user={user} />}
                    {start.length > 0 && (
                        <section id="start">
                            <h2>Getting started</h2>
                            {start.map((s) => (
                                <article key={s.id} className="adm-card guide-entry">
                                    <h3>{s.title}</h3>
                                    <ol>{s.steps.map((x) => <li key={x}>{x}</li>)}</ol>
                                </article>
                            ))}
                        </section>
                    )}
                    {flows.length > 0 && (
                        <section id="flows">
                            <h2>How the parts connect</h2>
                            {flows.map(([title, steps]) => (
                                <article key={title} className="adm-card guide-entry">
                                    <h3>{title}</h3>
                                    <ol>{steps.map((x) => <li key={x}>{x}</li>)}</ol>
                                </article>
                            ))}
                        </section>
                    )}
                    {groups.map((g) => (
                        <section key={g.label} id={`group-${g.label.replace(/\W+/g, '-').toLowerCase()}`}>
                            <h2>{g.label}</h2>
                            {g.items.map((n) => <Entry key={n.to} item={n} entry={GUIDE[n.to]} open={n.open} extras={MORE.filter((m) => m.parent === n.to)} />)}
                        </section>
                    ))}
                    {roles.length > 0 && (
                        <section id="roles">
                            <h2>Roles at a glance</h2>
                            <p className="adm-muted">These are the standard roles. A Super Admin can change what any role may do, so check “Your access” above for your own sign-in.</p>
                            <div className="adm-table-wrap">
                                <table className="adm-table">
                                    <thead><tr><th scope="col">Role</th><th scope="col">What it can do</th></tr></thead>
                                    <tbody>{roles.map(([r, t]) => <tr key={r}><td><strong>{r}</strong></td><td>{t}</td></tr>)}</tbody>
                                </table>
                            </div>
                        </section>
                    )}
                    {shown(faq).length > 0 && (
                        <section id="faq">
                            <h2>Questions</h2>
                            {faq.map(([a, b]) => <article key={a} className="adm-card guide-entry"><h3>{a}</h3><p>{b}</p></article>)}
                        </section>
                    )}
                    {none && <p className="adm-muted">Nothing in the guide matches “{term}”. Try a shorter word, or switch to Everything.</p>}
                </div>
            </div>
        </div>
    );
};

export default UserGuide;
