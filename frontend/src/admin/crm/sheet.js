// Excel / CSV import and export. The xlsx library is large, so it loads only when first used.
const loadXlsx = () => import('xlsx');

const COLUMNS = [
    ['serialNo', 'S.No'],
    ['source', 'Lead Source'],
    ['region', 'Region'],
    ['opportunity', 'Opportunity'],
    ['companyName', 'Company Name'],
    ['contactPerson', 'Contact Name'],
    ['designation', 'Contact Title'],
    ['phone', 'Mobile No / Direct No'],
    ['email', 'Email ID'],
    ['linkedin', 'LinkedIn Profile'],
    ['location', 'Location'],
    ['country', 'Country'],
    ['website', 'Website'],
    ['leadStatus', 'Lead Status'],
    ['currentStatus', 'Current Status'],
    ['notes', 'Remarks'],
    ['contractValue', 'TCV'],
    ['currency', 'Currency'],
    ['orderBook', 'OB'],
];

const normalise = (header) => String(header).toLowerCase().replace(/[^a-z0-9]+/g, '');

const ALIASES = {
    sno: 'serialNo', serialno: 'serialNo', source: 'source', company: 'companyName', organisation: 'companyName',
    organization: 'companyName', contactperson: 'contactPerson', contact: 'contactPerson', name: 'contactPerson',
    designation: 'designation', title: 'designation', phone: 'phone', mobile: 'phone', mobileno: 'phone',
    email: 'email', linkedin: 'linkedin', city: 'location', country: 'country', status: 'leadStatus',
    notes: 'notes', totalcontractvalue: 'contractValue', contractvalue: 'contractValue', orderbook: 'orderBook',
    website: 'website', industry: 'industry',
};
COLUMNS.forEach(([key, header]) => { ALIASES[normalise(header)] = key; });

// CSV is plain text: decode it ourselves (UTF-8, or the Windows encoding older Excel saves) and keep every
// cell as typed, so accented and Indian-language names survive and phone numbers keep their "+".
const readBook = async (XLSX, file) => {
    const bytes = await file.arrayBuffer();
    if (!/\.csv$/i.test(file.name)) return XLSX.read(bytes, { type: 'array' });
    let text;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        text = new TextDecoder('windows-1252').decode(bytes);
    }
    return XLSX.read(text, { type: 'string', raw: true });
};

export const readLeadSheet = async (file) => {
    const XLSX = await loadXlsx();
    const book = await readBook(XLSX, file);
    const raw = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: '' });
    const headers = raw.length ? Object.keys(raw[0]) : [];
    const matched = headers.filter((h) => ALIASES[normalise(h)]);
    const rows = raw.map((source, index) => {
        const row = { row: index + 2 };
        matched.forEach((h) => {
            const value = String(source[h]).trim();
            if (value) row[ALIASES[normalise(h)]] = value;
        });
        if (row.opportunity) row.services = row.opportunity;
        if (row.location && !row.country) row.country = row.location;
        return row;
    });
    return { rows, ignored: headers.filter((h) => !ALIASES[normalise(h)]), hasCompany: matched.some((h) => ALIASES[normalise(h)] === 'companyName') };
};

const save = async (rows, sheetName, fileName) => {
    const XLSX = await loadXlsx();
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), sheetName);
    XLSX.writeFile(book, fileName);
};

export const downloadTemplate = () => save(
    [Object.fromEntries(COLUMNS.map(([key, header]) => [header, {
        serialNo: 1, source: 'LinkedIn', companyName: 'Acme Soft Ltd', contactPerson: 'Jane Doe',
        phone: '+1 555 0100', email: 'jane@example.com', leadStatus: 'Warm', currentStatus: 'No Response Yet',
        contractValue: 120000, currency: 'USD',
    }[key] ?? '']))],
    'Leads',
    'crm-lead-import-template.xlsx'
);

export const exportLeads = (leads) => save(
    leads.map((lead, index) => ({
        ...Object.fromEntries(COLUMNS.map(([key, header]) => [header, lead[key] ?? ''])),
        'S.No': index + 1,
        'Lead ID': lead.leadId,
        Stage: lead.stage,
        Owner: lead.owner?.name || '',
    })),
    'Leads',
    'crm-leads.xlsx'
);

export const exportErrors = (errors) =>
    save(errors.map((e) => ({ Row: e.row, Reason: e.reason })), 'Errors', 'crm-import-errors.xlsx');
