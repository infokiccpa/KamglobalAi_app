// An amount written out, as printed on invoices. Rupees are grouped in lakh and crore.
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
    'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const NAMES = {
    INR: ['Rupees', 'Paise'], KWD: ['Kuwaiti Dinars', 'Fils'], USD: ['US Dollars', 'Cents'], EUR: ['Euros', 'Cents'],
    GBP: ['Pounds Sterling', 'Pence'], AED: ['UAE Dirhams', 'Fils'], SAR: ['Saudi Riyals', 'Halalas'],
};
const WESTERN = [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand'], [100, 'Hundred']];
const INDIAN = [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand'], [100, 'Hundred']];

const spell = (n, scales) => {
    for (const [size, name] of scales) {
        if (n >= size) return [spell(Math.floor(n / size), scales), name, spell(n % size, scales)].filter(Boolean).join(' ');
    }
    return n < 20 ? ONES[n] : [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' ');
};

// `minor` is the amount in the currency's smallest unit.
const inWords = (minor, currency) => {
    const size = 10 ** new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
    const [major, small] = NAMES[currency] || [currency, ''];
    const scales = currency === 'INR' ? INDIAN : WESTERN;
    const whole = Math.floor(minor / size);
    const rest = minor % size;
    const tail = rest ? ` and ${small ? `${spell(rest, scales)} ${small}` : `${rest}/${size}`}` : '';
    return `${major} ${spell(whole, scales) || 'Zero'}${tail} Only`;
};

module.exports = { inWords };
