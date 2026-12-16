export const HR = '/api/admin/hr';

export const PRIVATE_LABELS = {
    bankName: 'Bank name',
    bankAccount: 'Account number / IBAN',
    bankCode: 'IFSC / SWIFT',
    panNumber: 'PAN',
    civilId: 'Civil ID',
    passportNumber: 'Passport number',
};

export const DOCUMENT_LABELS = {
    passport: 'Passport',
    civil_id: 'Civil ID',
    visa: 'Visa',
    contract: 'Contract',
    id_proof: 'ID proof',
    certificate: 'Certificate',
    other: 'Other',
};

export const MARK_LABELS = { P: 'Present', L: 'Leave', '½': 'Half day leave', H: 'Holiday', W: 'Weekly off', A: 'Absent' };

// Dates arrive as "YYYY-MM-DD" and are shown as written, without timezone shifts.
export const showDay = (value) =>
    value ? new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–';

export const thisMonth = () => new Date().toISOString().slice(0, 7);
