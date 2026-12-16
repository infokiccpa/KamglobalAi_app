// A plain A4 copy of a quotation, invoice or credit note, for attaching to mail.
// Uses the built-in PDF fonts, which hold Latin letters only: amounts are written with the currency code.
const PDFDocument = require('pdfkit');
const fin = require('./finance');

const TITLES = { quote: 'Quotation', invoice: 'Invoice', credit_note: 'Credit note' };

const invoicePdf = (doc) => new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 48 });
    const parts = [];
    pdf.on('data', (chunk) => parts.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(parts)));
    pdf.on('error', reject);

    const money = (v) => `${doc.currency} ${fin.fromMinor(v, doc.currency).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`;
    const seller = doc.seller || {};
    const buyer = doc.buyer || {};
    const line = (text, size = 10, font = 'Helvetica', options = {}) => pdf.font(font).fontSize(size).text(text, options);

    line(seller.legalName || '', 16, 'Helvetica-Bold');
    [seller.address, [seller.city, seller.state, seller.pincode].filter(Boolean).join(', '), seller.taxId && `Tax ID: ${seller.taxId}`, seller.email, seller.phone]
        .filter(Boolean).forEach((t) => line(t));
    pdf.moveDown();
    line(TITLES[doc.kind], 14, 'Helvetica-Bold');
    line(`${doc.number}    Date: ${doc.date}${doc.dueDate ? `    Due: ${doc.dueDate}` : ''}`);
    pdf.moveDown();
    line('Billed to', 9);
    line(buyer.name || '', 11, 'Helvetica-Bold');
    [buyer.address, [buyer.state, buyer.country].filter(Boolean).join(', '), buyer.taxId && `Tax ID: ${buyer.taxId}`].filter(Boolean).forEach((t) => line(t));
    pdf.moveDown();

    // Columns: description, quantity, rate, tax %, amount.
    const columns = [[48, 220, 'left'], [274, 40, 'right'], [320, 90, 'right'], [414, 35, 'right'], [453, 94, 'right']];
    const row = (cells, font) => {
        pdf.font(font).fontSize(9);
        const height = Math.max(...cells.map((c, i) => pdf.heightOfString(c, { width: columns[i][1] })));
        if (pdf.y + height > pdf.page.height - 130) pdf.addPage();
        const y = pdf.y;
        cells.forEach((c, i) => pdf.text(c, columns[i][0], y, { width: columns[i][1], align: columns[i][2] }));
        pdf.y = y + height + 4;
        pdf.moveTo(48, pdf.y).lineTo(547, pdf.y).strokeColor('#cccccc').stroke();
        pdf.y += 4;
        pdf.x = 48;
    };
    row(['Description', 'Qty', 'Rate', 'Tax', 'Amount'], 'Helvetica-Bold');
    doc.lines.forEach((l) => row([l.hsn ? `${l.description} (HSN/SAC ${l.hsn})` : l.description, String(l.qty), money(l.rate), `${l.taxRate || 0}%`, money(l.amount)], 'Helvetica'));

    pdf.moveDown(0.5);
    const total = (label, value, font = 'Helvetica') => line(`${label}: ${money(value)}`, 10, font, { align: 'right' });
    total('Subtotal', doc.subtotal);
    [['CGST', doc.cgst], ['SGST', doc.sgst], ['IGST', doc.igst]].filter(([, v]) => v).forEach(([name, v]) => total(name, v));
    if (doc.taxTotal && !doc.cgst && !doc.igst) total('Tax', doc.taxTotal);
    total('Total', doc.total, 'Helvetica-Bold');
    const due = doc.total - doc.paid - doc.credited;
    if (doc.kind === 'invoice' && due !== doc.total) total('Still to pay', due, 'Helvetica-Bold');
    pdf.moveDown();
    if (doc.einvoice?.irn) line(`IRN: ${doc.einvoice.irn}`, 8);
    if (doc.kind !== 'credit_note' && seller.bankDetails) line(`Payment to: ${seller.bankDetails}`);
    if (doc.notes) line(doc.notes);
    if (doc.terms) line(doc.terms, 8);
    pdf.moveDown(2);
    line(`For ${seller.legalName || ''}`, 10, 'Helvetica', { align: 'right' });
    pdf.moveDown(2);
    line('Authorised signatory', 10, 'Helvetica', { align: 'right' });
    pdf.end();
});

module.exports = { invoicePdf };
