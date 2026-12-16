// Bringing existing records in from a spreadsheet when the company moves over to the panel.
// Each row is checked on its own: good rows are saved, the others are listed with the reason.
const Branch = require('../models/Branch');
const CrmCounter = require('../models/CrmCounter');
const Employee = require('../models/Employee');
const { Party, FinDocument } = require('../models/Finance');
const { audit } = require('../services/audit');
const { allBranches, isDay } = require('../services/hr');
const { escapeRegex } = require('../utils/http');
const fin = require('../services/finance');

const MAX_ROWS = 2000;
const fail = (res, status, error) => res.status(status).json({ success: false, error });
const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const same = (name) => new RegExp(`^${escapeRegex(name)}$`, 'i');

const run = async (req, res, what, one) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) return fail(res, 400, 'The file has no rows');
    if (rows.length > MAX_ROWS) return fail(res, 400, `Import at most ${MAX_ROWS} rows at a time`);
    let added = 0;
    const skipped = [];
    for (const [i, row] of rows.entries()) {
        try {
            const problem = await one(row || {});
            // Row 1 of the sheet holds the column names.
            if (problem) skipped.push(`Row ${i + 2}: ${problem}`);
            else added += 1;
        } catch (err) {
            skipped.push(`Row ${i + 2}: ${err.name === 'ValidationError' ? 'a value is not allowed' : 'could not be saved'}`);
        }
    }
    await audit(req, 'import', what, { label: `${added} added, ${skipped.length} skipped` });
    return res.json({ success: true, data: { added, skipped: skipped.slice(0, 100) } });
};

const branchNamed = (branches, text) => branches.find((b) => [b.code, b.name].some((v) => v.toLowerCase() === clean(text).toLowerCase()));
const TYPES = ['full_time', 'contract', 'intern', 'part_time'];

// @route   POST /api/admin/hr/employees/import   { rows }
const importEmployees = async (req, res) => {
    const branches = await allBranches();
    return run(req, res, 'employees', async (row) => {
        const name = clean(row.name, 120);
        const branch = branchNamed(branches, row.branch);
        if (!name) return 'no name';
        if (!branch) return 'branch not recognised (use its code or name)';
        if (req.hrScope === 'branch' && String(branch._id) !== String(req.user.branch)) return 'you can only add to your own branch';
        const joinedOn = clean(row.joinedon);
        if (joinedOn && !isDay(joinedOn)) return 'joining date must look like 2025-04-01';
        const type = clean(row.type).toLowerCase().replace(/[ -]/g, '_') || 'full_time';
        if (!TYPES.includes(type)) return 'type must be full_time, contract, intern or part_time';
        if (await Employee.exists({ name: same(name), branch: branch._id })) return `${name} is already there`;
        const [code] = await CrmCounter.reserve('employee', 'KG-EMP', 1);
        await Employee.create({
            code, name, branch: branch._id, type, joinedOn, department: clean(row.department, 120), designation: clean(row.designation, 120),
            workEmail: clean(row.workemail, 120), phone: clean(row.phone, 40),
        });
        return null;
    });
};

// @route   POST /api/admin/fin/parties/import   { rows }
const importParties = (req, res) => run(req, res, 'customers and vendors', async (row) => {
    const name = clean(row.name);
    const kind = clean(row.kind).toLowerCase() || 'customer';
    if (!name) return 'no name';
    if (!['customer', 'vendor'].includes(kind)) return 'kind must be customer or vendor';
    if (await Party.exists({ kind, name: same(name) })) return `${name} is already there`;
    await Party.create({
        kind, name, email: clean(row.email), phone: clean(row.phone, 40), address: clean(row.address, 600), city: clean(row.city, 60),
        state: clean(row.state, 60), country: clean(row.country, 2), taxId: clean(row.taxid, 30), pincode: clean(row.pincode, 10),
    });
    return null;
});

// Invoices raised before the move that are still unpaid: only the balance, so it can be chased and paid here.
// They are not sales of this system, so they stay out of sales figures and tax registers.
// @route   POST /api/admin/fin/opening-invoices   { branch, rows }
const importOpening = async (req, res) => {
    const branch = await fin.findBranch(req, req.body?.branch);
    if (!branch) return fail(res, 400, 'Choose a branch');
    const company = await fin.companyFor(await Branch.findById(branch._id));
    return run(req, res, 'opening invoices', async (row) => {
        const name = clean(row.customer);
        const number = clean(row.number, 60);
        const date = clean(row.date);
        const dueDate = clean(row.duedate);
        const currency = clean(row.currency).toUpperCase() || branch.currency;
        if (!name || !number) return 'customer and invoice number are needed';
        if (!isDay(date) || (dueDate && !isDay(dueDate))) return 'dates must look like 2025-04-01';
        if (!fin.isCurrency(currency)) return 'currency not recognised';
        const amount = fin.toMinor(row.amount, currency);
        if (!(amount > 0)) return 'amount still to be paid is needed';
        const locked = fin.lockError(company, date);
        if (locked) return locked;
        if (await FinDocument.exists({ branch: branch._id, number })) return `invoice ${number} is already there`;
        const customer = await Party.findOne({ kind: 'customer', name: same(name) }) || await Party.create({ kind: 'customer', name });
        await FinDocument.create({
            kind: 'invoice', opening: true, branch: branch._id, number, status: 'issued', date, dueDate, customer: customer._id, currency, taxType: 'none',
            lines: [{ description: 'Balance brought forward', qty: 1, rate: amount, amount, tax: 0 }], subtotal: amount, total: amount,
            exchangeRate: await fin.rateOn(currency, branch.currency, date),
            seller: { legalName: company.legalName, email: company.email, bankDetails: company.bankDetails },
            buyer: { name: customer.name, address: customer.address, state: customer.state, country: customer.country, taxId: customer.taxId },
            createdBy: req.user._id, issuedBy: req.user._id,
        });
        return null;
    });
};

module.exports = { importEmployees, importParties, importOpening };
