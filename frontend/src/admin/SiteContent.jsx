import { useState } from 'react';
import { useSend } from './useSend';
import { can } from './session';
import RowList from './fin/RowList';
import { PageTitle, Spinner, ErrorNote, Field } from './AdminUi';
import { founderProfile, executiveBoard } from '../data/leadershipContent';
import { hrStats, hrTechnology } from '../data/hrWorkforce';
import { apiUrl } from '../lib/api';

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

// Shrinks the picture so it can be sent, keeping any transparent background.
// An icon is made square, with the picture centred and nothing cut off.
const shrinkLogo = async (file, square) => {
    const image = await createImageBitmap(file);
    const scale = square ? Math.min(256 / image.width, 256 / image.height) : Math.min(1, 640 / image.width, 360 / image.height);
    const canvas = document.createElement('canvas');
    const [w, h] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
    canvas.width = square ? 256 : w;
    canvas.height = square ? 256 : h;
    canvas.getContext('2d').drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    const png = canvas.toDataURL('image/png');
    if (png.length <= 140000) return png;
    const webp = canvas.toDataURL('image/webp', 0.9);
    if (webp.startsWith('data:image/webp') && webp.length <= 140000) return webp;
    throw new Error('This picture is too detailed. Use a simpler or smaller logo.');
};

const Picture = ({ field, title, intro, fallback, square, version, send }) => {
    const [preview, setPreview] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [inputKey, setInputKey] = useState(0);
    const shown = preview || (version ? apiUrl(`/api/site/${field}?v=${version}`) : fallback);
    const choose = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setError('');
        setBusy(true);
        try {
            if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPG or WebP picture');
            const image = await shrinkLogo(file, square);
            if (await send(`${URL_BASE}/${field}`, { method: 'PUT', body: { image } })) setPreview(image);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
            setInputKey((k) => k + 1);
        }
    };
    const reset = async () => {
        if (window.confirm('Go back to the built-in one?') && await send(`${URL_BASE}/${field}`, { method: 'DELETE' })) setPreview(fallback);
    };
    return (
        <section className="adm-card adm-form">
            <h2>{title}</h2>
            <p className="adm-muted">{intro} A PNG with a clear background works best. It is shrunk before it is saved, and shows within a minute.</p>
            <img src={shown} alt={`Current ${title.toLowerCase()}`} style={{ maxWidth: square ? 64 : 240, maxHeight: square ? 64 : 120, objectFit: 'contain', background: '#fff', padding: 8, borderRadius: 12 }} />
            <ErrorNote>{error}</ErrorNote>
            <div className="adm-form-actions">
                <label className="adm-btn adm-btn--primary">{busy ? 'Saving…' : `Upload ${title.toLowerCase() === 'logo' ? 'a logo' : 'an icon'}`}<input key={inputKey} type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={choose} /></label>
                {(version || preview) && <button type="button" className="adm-btn" onClick={reset}>Use the built-in one</button>}
            </div>
        </section>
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
                    <Picture field="logo" title="Logo" intro="Shown in the website header and footer, on the admin sign-in page and in the admin sidebar." fallback="/logo.png?v=7" version={data.logoVersion} send={send} />
                    <Picture field="favicon" title="Browser tab icon" intro="The small icon in the browser tab and bookmarks, for the website and the admin panel. Use a square picture." fallback="/favicon-32x32.png?v=9" square version={data.faviconVersion} send={send} />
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
