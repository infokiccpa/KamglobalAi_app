export const COMPANY = {
    brand: 'KAM Global AI',
    legalName: 'Kam Global for Digital AI Media Solutions Pvt. Ltd.',
    backing: 'Backed by KAM Group, Kuwait',
    email: 'info@kamglobalai.com',
    phone: '+91 9900007072',
    tel: '+919900007072',
    whatsapp: '919900007072',
    kuwaitPhone: '+965 22289927',
    kuwaitTel: '+96522289927',
    kuwaitWhatsapp: '96522289927',
    phones: [
        { phone: '+91 9900007072', tel: '+919900007072' },
    ],
    social: [
        {
            id: 'linkedin',
            label: 'LinkedIn',
            href: 'https://www.linkedin.com/company/kam-global-group/',
        },
        {
            id: 'instagram',
            label: 'Instagram',
            href: 'https://www.instagram.com/kam_global_ai/',
        },
        {
            id: 'facebook',
            label: 'Facebook',
            href: 'https://www.facebook.com/people/Kam-Global-AI/61577473408868/',
        },
        {
            id: 'youtube',
            label: 'YouTube',
            href: 'https://www.youtube.com/@KamGlobalGroup',
        },
    ],
};

const DEFAULT_WHATSAPP_MESSAGE = 'Hello, I am contacting KAM Global AI from the website. Please let me know a suitable time to speak.';

export const whatsappLink = (message, number = COMPANY.whatsapp) =>
    `https://wa.me/${number}?text=${encodeURIComponent(message || DEFAULT_WHATSAPP_MESSAGE)}`;

/** Assist / WhatsApp routing — India delivery vs World (GCC & global HQ line) */
export const WA_OFFICES = [
    {
        id: 'india',
        label: 'India',
        note: 'Delivery · Asia & beyond',
        phone: COMPANY.phone,
        whatsapp: COMPANY.whatsapp,
        regions: ['india', 'asia', 'in'],
    },
    {
        id: 'world',
        label: 'World',
        note: 'HQ · GCC & global',
        phone: COMPANY.kuwaitPhone,
        whatsapp: COMPANY.kuwaitWhatsapp,
        regions: ['world', 'gcc', 'kuwait', 'middle east', 'global', 'europe', 'africa', 'americas'],
    },
];

export const getWaOffice = (regionId = 'world') =>
    WA_OFFICES.find((office) => office.id === regionId) || WA_OFFICES[1];

export const ISO_27001 = {
    standard: 'ISO/IEC 27001:2022',
    system: 'Information Security Management System',
    legalName: 'KAM Global for Digital & AI Media Solutions Private Limited',
    scope: 'Providing consultancy for web and software development services.',
    statement: 'Statement of Applicability version 1.0, dated 24 June 2026.',
    number: '26MEQXN76',
    registered: '15 October 2026',
    issued: '15 October 2026',
    expires: '14 October 2029',
    surveillance: '15 September 2027 and 15 September 2028',
    body: 'Magnitude Management Services LLC',
};
