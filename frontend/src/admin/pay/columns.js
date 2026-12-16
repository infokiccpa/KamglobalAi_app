export const LINE_COLUMNS = [
    ['name', 'Name', { maxLength: 80 }],
    ['type', 'Type', { options: [['earning', 'Earning'], ['deduction', 'Deduction']] }],
    ['amount', 'Amount', { type: 'number', min: 0, step: 'any', required: true }],
];
