const mongoose = require('mongoose');

// Wording and facts the website shows that staff keep up to date. An empty part leaves the website's
// built-in text in place, so nothing breaks before anything is filled in.
const line = { _id: false };
const siteSchema = new mongoose.Schema(
    {
        _id: String,
        founder: {
            name: { type: String, trim: true, maxlength: 80 },
            messageLead: { type: String, trim: true, maxlength: 1200 },
            featuredQuote: { type: String, trim: true, maxlength: 600 },
        },
        board: [{ ...line, name: { type: String, trim: true, maxlength: 80 }, title: { type: String, trim: true, maxlength: 80 }, focus: { type: String, trim: true, maxlength: 200 }, featured: Boolean }],
        // A figure with no value stays off the website.
        stats: [{ ...line, key: String, value: { type: Number, min: 0, max: 10000000, default: null }, suffix: { type: String, trim: true, maxlength: 3 }, label: { type: String, trim: true, maxlength: 60 } }],
        // The logo shown on the website and in the admin panel. The picture itself is never sent with the text; see /api/site/logo.
        logo: { data: { type: String, select: false }, version: Number },
        favicon: { data: { type: String, select: false }, version: Number },
        company: {
            legalName: { type: String, trim: true, maxlength: 160 },
            cin: { type: String, trim: true, maxlength: 40 },
            gstin: { type: String, trim: true, maxlength: 40 },
            registeredOffice: { type: String, trim: true, maxlength: 300 },
        },
        emails: [{ ...line, label: { type: String, trim: true, maxlength: 60 }, email: { type: String, trim: true, lowercase: true, maxlength: 160 } }],
        hrTech: {
            type: Map,
            of: new mongoose.Schema({
                intro: { type: String, trim: true, maxlength: 1500 },
                features: [{ ...line, title: { type: String, trim: true, maxlength: 80 }, desc: { type: String, trim: true, maxlength: 240 } }],
            }, { _id: false }),
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('SiteContent', siteSchema, 'site_content');
