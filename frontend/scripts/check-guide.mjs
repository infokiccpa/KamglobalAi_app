// Fails when a sidebar page has no entry in the user guide, or the guide describes a page that is gone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = fs.readFileSync(path.join(here, '../src/admin/AdminApp.jsx'), 'utf8');
const nav = app.slice(app.indexOf('const NAV = ['), app.indexOf('const allowed ='));
const pages = [...nav.matchAll(/to: '(\/admin[^']*)'/g)].map((m) => m[1]);
const { GUIDE, MORE } = await import(`file://${path.join(here, '../src/admin/guide/content.js').replace(/\\/g, '/')}`);

const missing = pages.filter((p) => !GUIDE[p]);
const stale = Object.keys(GUIDE).filter((p) => !pages.includes(p));
const orphans = MORE.filter((m) => !GUIDE[m.parent]).map((m) => m.title);
const thin = Object.entries(GUIDE).filter(([, g]) => !g.what || !g.how?.length || !g.who).map(([p]) => p);

if (missing.length || stale.length || orphans.length || thin.length) {
    if (missing.length) console.error(`No guide entry for: ${missing.join(', ')}`);
    if (stale.length) console.error(`Guide entries with no sidebar page: ${stale.join(', ')}`);
    if (orphans.length) console.error(`Extra pages whose parent has no entry: ${orphans.join(', ')}`);
    if (thin.length) console.error(`Entries missing what, how or who: ${thin.join(', ')}`);
    process.exit(1);
}
console.log(`User guide covers all ${pages.length} sidebar pages.`);
