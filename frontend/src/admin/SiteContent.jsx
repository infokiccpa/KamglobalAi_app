import { useState } from 'react';
import { useSend } from './useSend';
import { can } from './session';
import RowList from './fin/RowList';
import { PageTitle, Spinner, ErrorNote, Field } from './AdminUi';
import { founderProfile, executiveBoard } from '../data/leadershipContent';
import { hrStats, hrTechnology } from '../data/hrWorkforce';

const URL_BASE = '/api/admin/site';
const FIGURES = { years: 'Years of experience', clients: 'Clients served', industries: 'Industries supported', countries: 'Countries in focus' };

// One part of the website's wording, saved on its own.
const Part = ({ title, hint, name, value, send, children }) => {
    const [saved, setSaved] = useState(false);
    const submit = async (e) => {
        e.preventDefault();
        setSaved(false);
        if (await send(URL_BASE, { method: 'PUT', body: { [name]: value } })) setSaved(true);
    };
    return (
        <form className="adm-card adm-form" onSubmit={submit} onChange={() => setSaved(false)}>
            <h2>{title}</h2>
            {hint && <p className="adm-muted">{hint}</p>}
            {children}
            {saved && <p className="adm-success" role="status">Saved. It is on the website now.</p>}
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary">Save</button></div>
        </form>
    );
};

const Founder = ({ saved, send }) => {
    const [v, setV] = useState({ name: saved?.name || founderProfile.name, messageLead: saved?.messageLead || founderProfile.messageLead, featuredQuote: saved?.featuredQuote || founderProfile.featuredQuote });
    const set = (key) => (e) => setV((f) => ({ ...f, [key]: e.target.value }));
    return (
        <Part title="Founder message" hint="Shown on the About page." name="founder" value={v} send={send}>
            <div className="adm-grid">
                <Field label="Name"><input maxLength={80} value={v.name} onChange={set('name')} /></Field>
                <Field label="Opening of the message" full><textarea rows={4} maxLength={1200} value={v.messageLead} onChange={set('messageLead')} /></Field>
                <Field label="Highlighted quote" full><textarea rows={3} maxLength={600} value={v.featuredQuote} onChange={set('featuredQuote')} /></Field>
            </div>
        </Part>
    );
};

const Board = ({ saved, send }) => {
    const toRows = (list) => list.map((p) => ({ ...p, featured: p.featured ? 'true' : 'false' }));
    const [rows, setRows] = useState(toRows(saved?.length ? saved : executiveBoard));
    return (
        <Part title="Leadership" hint="The Executive Board on the About page, in this order." name="board" value={rows.map((r) => ({ ...r, featured: r.featured === 'true' }))} send={send}>
            <RowList
                title="People"
                columns={[['name', 'Name'], ['title', 'Title'], ['focus', 'What they lead'], ['featured', 'Featured', { options: [['false', 'Normal'], ['true', 'Featured']] }]]}
                rows={rows} onChange={setRows} addLabel="Add person"
            />
        </Part>
    );
};

const Figures = ({ saved, send }) => {
    const [rows, setRows] = useState(() => hrStats.map((s) => {
        const mine = saved?.find((x) => x.key === s.key);
        return { key: s.key, value: mine?.value ?? '', suffix: mine?.suffix ?? s.suffix, label: mine?.label || s.label };
    }));
    const set = (i, key, value) => setRows((r) => r.map((row, n) => (n === i ? { ...row, [key]: value } : row)));
    return (
        <Part title="Company figures" hint="Shown on the HR & Workforce page. A figure with no number stays hidden, so enter only numbers you have confirmed." name="stats" value={rows} send={send}>
            <div className="adm-grid">
                {rows.map((row, i) => (
                    <fieldset className="fin-rows" key={row.key}>
                        <legend>{FIGURES[row.key]}</legend>
                        <Field label="Number"><input type="number" min="0" step="1" value={row.value} onChange={(e) => set(i, 'value', e.target.value)} /></Field>
                        <Field label="After the number" hint="Such as +"><input maxLength={3} value={row.suffix} onChange={(e) => set(i, 'suffix', e.target.value)} /></Field>
                        <Field label="Wording"><input maxLength={60} value={row.label} onChange={(e) => set(i, 'label', e.target.value)} /></Field>
                    </fieldset>
                ))}
            </div>
        </Part>
    );
};

const Company = ({ saved, send }) => {
    const [v, setV] = useState({ legalName: '', cin: '', gstin: '', registeredOffice: '', ...saved });
    const set = (key) => (e) => setV((f) => ({ ...f, [key]: e.target.value }));
    return (
        <Part title="Company details" hint="Shown at the bottom of every page. Leave a box empty to leave it out." name="company" value={v} send={send}>
            <div className="adm-grid">
                <Field label="Registered company name" hint="Empty keeps the name already on the website."><input maxLength={160} value={v.legalName} onChange={set('legalName')} /></Field>
                <Field label="CIN"><input maxLength={40} value={v.cin} onChange={set('cin')} /></Field>
                <Field label="GSTIN"><input maxLength={40} value={v.gstin} onChange={set('gstin')} /></Field>
                <Field label="Registered office" full><input maxLength={300} value={v.registeredOffice} onChange={set('registeredOffice')} /></Field>
            </div>
        </Part>
    );
};

const Emails = ({ saved, send }) => {
    const [rows, setRows] = useState(saved || []);
    return (
        <Part title="More email addresses" hint="Added to “How can we help?” on the Contact page." name="emails" value={rows} send={send}>
            <RowList title="Addresses" columns={[['label', 'What it is for'], ['email', 'Email', { type: 'email' }]]} rows={rows} onChange={setRows} addLabel="Add address" />
        </Part>
    );
};

const HrTech = ({ saved, send }) => {
    const [v, setV] = useState(() => Object.fromEntries(hrTechnology.map((t) => [t.slug, { intro: saved?.[t.slug]?.intro || '', features: saved?.[t.slug]?.features || [] }])));
    const set = (slug, key, value) => setV((f) => ({ ...f, [slug]: { ...f[slug], [key]: value } }));
    return (
        <Part title="HR technology pages" hint="Extra text and features on the ATS, HRMS and Payroll pages. Features here are added to the ones already shown." name="hrTech" value={v} send={send}>
            {hrTechnology.map((t) => (
                <div key={t.slug}>
                    <h3>{t.name}</h3>
                    <Field label={`About the ${t.name}`} full><textarea rows={3} maxLength={1500} value={v[t.slug].intro} onChange={(e) => set(t.slug, 'intro', e.target.value)} /></Field>
                    <RowList title={`${t.name} features`} columns={[['title', 'Feature'], ['desc', 'What it does']]} rows={v[t.slug].features} onChange={(rows) => set(t.slug, 'features', rows)} addLabel="Add feature" />
                </div>
            ))}
        </Part>
    );
};

const SiteContent = ({ user }) => {
    const { res, error, send } = useSend(URL_BASE);
    const data = res?.data;
    return (
        <>
            <PageTitle title="Site content" sub="Text and facts on the public website that you keep up to date here. Changes show within a minute." />
            <ErrorNote>{error}</ErrorNote>
            {!data ? <Spinner /> : (
                <fieldset className="adm-bare" disabled={!can(user, 'resources', 'write')}>
                    <Founder saved={data.founder} send={send} />
                    <Board saved={data.board} send={send} />
                    <Figures saved={data.stats} send={send} />
                    <Company saved={data.company} send={send} />
                    <Emails saved={data.emails} send={send} />
                    <HrTech saved={data.hrTech} send={send} />
                </fieldset>
            )}
        </>
    );
};

export default SiteContent;
