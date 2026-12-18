export const contactLink = (subject, type, extras = {}) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (subject) params.set('subject', subject);
    if (extras.projectSize) params.set('projectSize', extras.projectSize);
    const query = params.toString();
    return `/contact${query ? `?${query}` : ''}#form`;
};

/** Contact form pre-set for a single / customised service engagement. */
export const singleServiceLink = (subject = 'Customised service') =>
    contactLink(subject, 'General Enquiry', { projectSize: 'Single/customised service' });

export const ENQUIRY_TYPES = [
    'Technology Services',
    'Global Outsourcing',
    'HR & Workforce',
    'Candidate Registration',
    'Request Talent',
    'Request a Proposal',
    'Discovery Call',
    'Product Demo',
    'Partnership',
    'Careers',
    'General Enquiry',
];

export const discoveryLink = (subject) => contactLink(subject, 'Discovery Call');
export const proposalLink = (subject) => contactLink(subject, 'Request a Proposal');
export const talentLink = (subject) => contactLink(subject, 'Request Talent');
export const demoLink = (product) => contactLink(product, 'Product Demo');
