// Dropdown lists that a Super Admin can change. The defaults live in config/crm.js; saved values replace
// them in place, so the rest of the CRM keeps reading C.STAGES, C.SOURCES and so on.
const mongoose = require('mongoose');
const C = require('../config/crm');

const settingsSchema = new mongoose.Schema({ _id: String, lists: mongoose.Schema.Types.Mixed }, { minimize: false });
const CrmSettings = mongoose.model('CrmSettings', settingsSchema, 'crm_settings');

const LISTS = {
    stages: 'STAGES',
    sources: 'SOURCES',
    currentStatuses: 'CURRENT_STATUSES',
    services: 'SERVICES',
    currencies: 'CURRENCIES',
};
// The CRM's own logic depends on these, so they cannot be removed or renamed.
const FIXED = {
    stages: ['New Lead', 'Qualified', 'Won', 'Lost'],
    sources: ['Website Form', 'Others'],
    currentStatuses: ['No Response Yet', 'Follow-Up in Progress', 'Project Won', 'Project Lost'],
    services: [],
    currencies: ['USD'],
};
const DEFAULTS = Object.fromEntries(Object.entries(LISTS).map(([key, name]) => [key, [...C[name]]]));

const apply = (key, values) => C[LISTS[key]].splice(0, C[LISTS[key]].length, ...values);
const current = () => Object.fromEntries(Object.entries(LISTS).map(([key, name]) => [key, [...C[name]]]));

const loadLists = async () => {
    const saved = (await CrmSettings.findById('lists').lean())?.lists || {};
    Object.keys(LISTS).forEach((key) => apply(key, saved[key] || DEFAULTS[key]));
};

// Trims, removes repeats, and puts back the fixed values.
const tidy = (key, input) => {
    const seen = new Set();
    let values = (Array.isArray(input) ? input : [])
        .map((v) => String(v).trim().slice(0, 60))
        .map((v) => (key === 'currencies' ? v.toUpperCase() : v))
        // A typed variant of a fixed value ("won") becomes the fixed one.
        .map((v) => FIXED[key].find((f) => f.toLowerCase() === v.toLowerCase()) || v)
        .filter((v) => v && !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase()))
        .slice(0, 40);
    FIXED[key].forEach((f) => { if (!values.includes(f)) values.push(f); });
    if (key === 'stages') {
        values = ['New Lead', ...values.filter((v) => !['New Lead', 'Won', 'Lost'].includes(v)), 'Won', 'Lost'];
    }
    return values;
};

const saveLists = (lists) => CrmSettings.findByIdAndUpdate('lists', { lists }, { upsert: true });

module.exports = { LISTS, FIXED, current, tidy, loadLists, saveLists, apply };
