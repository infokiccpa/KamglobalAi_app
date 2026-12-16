// Dropdown values for the sales CRM. The API sends these to the admin panel, so edit them here only.
const STAGES = ['New Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const LEAD_STATUSES = ['Cold', 'Warm', 'Hot', 'Won', 'Lost'];
const CURRENT_STATUSES = [
    'No Response Yet', 'Follow-Up in Progress', 'Intro Call Scheduled', 'Technical Demo Scheduled',
    'Proposal Submitted', 'Project Won', 'Project Lost',
];
const SOURCES = [
    'Meta Ads', 'Google Ads', 'LinkedIn', 'Facebook', 'Instagram', 'WhatsApp', 'Email',
    'Website Form', 'Referral', 'Others',
];
const SERVICES = [
    'Staff Augmentation', 'Dedicated Development Team', 'Project-Based Development',
    'IT Consulting', 'Technical Support', 'Managed IT Services',
];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'KWD', 'AED', 'SAR', 'SGD', 'AUD', 'CAD'];
const DEAL_STATUSES = ['draft', 'active', 'renewal_pending', 'expired', 'cancelled'];
const BILLING_MODELS = ['recurring', 'one_time', 'milestone'];
const ACTIVITY_TYPES = ['note', 'call', 'meeting', 'email', 'follow_up'];

// Short forms often typed in spreadsheets (compared without spaces or punctuation).
const ALIASES = {
    meta: 'Meta Ads', facebookads: 'Meta Ads', google: 'Google Ads', fb: 'Facebook', ig: 'Instagram',
    insta: 'Instagram', wa: 'WhatsApp', website: 'Website Form', webform: 'Website Form', other: 'Others',
    database: 'Others', closedwon: 'Won', closedlost: 'Lost', noresponse: 'No Response Yet',
    followup: 'Follow-Up in Progress', introcall: 'Intro Call Scheduled', technicaldemo: 'Technical Demo Scheduled',
    demoscheduled: 'Technical Demo Scheduled', proposal: 'Proposal Submitted', won: 'Project Won', lost: 'Project Lost',
};

module.exports = {
    ALIASES,
    STAGES, LEAD_STATUSES, CURRENT_STATUSES, SOURCES, SERVICES, CURRENCIES,
    DEAL_STATUSES, BILLING_MODELS, ACTIVITY_TYPES,
};
