// Employee records, their private details and documents, holidays and leave types.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { closeLogins } = require('../services/reminders');
const Employee = require('../models/Employee');
const User = require('../models/User');
const CrmCounter = require('../models/CrmCounter');
const { DOCUMENT_TYPES, EmployeeDocument, Holiday, LeaveType, HrSettings, onboardingItems, offerTemplate, namedLists } = require('../models/Hr');
const Application = require('../models/Application');
const { Company } = require('../models/Finance');
const { audit, diff } = require('../services/audit');
const secrets = require('../services/secrets');
const hr = require('../services/hr');

const { EMPLOYMENT_TYPES, EMPLOYEE_STATUSES, PRIVATE_FIELDS } = Employee;
const HR_DIR = 'uploads/hr';
const fail = (res, status, error) => res.status(status).json({ success: false, error });

const FIELDS = ['name', 'branch', 'department', 'designation', 'type', 'status', 'joinedOn', 'exitedOn', 'probationEnds', 'workEmail',
    'personalEmail', 'phone', 'dob', 'address', 'emergencyName', 'emergencyRelation', 'emergencyPhone'];
const AUDITED = ['name', 'user', 'branch', 'department', 'designation', 'type', 'status', 'joinedOn', 'exitedOn'];
const record = (e) => ({ id: e._id, label: `${e.code} ${e.name}` });
const drop = (file) => fs.promises.unlink(path.join(HR_DIR, path.basename(file))).catch(() => {});

const mask = (value) => (value.length > 4 ? `••••${value.slice(-4)}` : value && '••••');
const privateValues = (employee) => Object.fromEntries(PRIVATE_FIELDS.map((k) => [k, secrets.decrypt(employee.private?.[k])]));

// Bank and identity numbers leave the server masked; the full values need a separate, logged request.
const present = (employee, { withPrivate }) => {
    const out = employee.toObject();
    delete out.private;
    delete out.checklist;
    delete out.__v;
    if (withPrivate) out.private = Object.fromEntries(Object.entries(privateValues(employee)).map(([k, v]) => [k, mask(v)]));
    const login = employee.user?.name ? employee.user : null;
    if (login) {
        out.user = { _id: login._id, name: login.name, email: login.email };
        out.reportsTo = login.reportsTo?.name || '';
    }
    return out;
};
const withLogin = { path: 'user', select: 'name email reportsTo', populate: { path: 'reportsTo', select: 'name' } };

// @route   GET /api/admin/hr/me
const getMe = async (req, res) => {
    const own = await Employee.findOne({ user: req.user._id }).select('name code');
    if (!own) return fail(res, 404, 'Your login is not connected to an employee record yet. Ask HR.');
    res.json({ success: true, data: own });
};

// @route   GET /api/admin/hr/meta
const getMeta = async (req, res) => {
    const branches = await hr.allBranches();
    const canEdit = req.hr.includes('edit');
    const users = canEdit ? await User.find({ active: true }).select('name email').sort({ name: 1 }) : [];
    // The lists set under HR settings, plus anything already typed on a record.
    const set = await namedLists();
    const merged = async (field, list) => [...new Set([...list, ...(await Employee.distinct(field)).filter(Boolean)])].sort();
    const [departments, designations] = await Promise.all([merged('department', set.departments), merged('designation', set.designations)]);
    res.json({
        success: true,
        data: {
            branches,
            users,
            departments,
            designations,
            types: EMPLOYMENT_TYPES,
            statuses: EMPLOYEE_STATUSES,
            documentTypes: DOCUMENT_TYPES,
            privateFields: PRIVATE_FIELDS,
            privateReady: secrets.ready(),
            branchOnly: req.hrScope === 'branch' ? String(req.user.branch || '') : '',
        },
    });
};

// @route   GET /api/admin/hr/employees
const listEmployees = async (req, res) => {
    const filter = [await hr.employeeFilter(req)];
    if (mongoose.isValidObjectId(req.query.branch)) filter.push({ branch: req.query.branch });
    if (EMPLOYEE_STATUSES.includes(req.query.status)) filter.push({ status: req.query.status });
    const data = await Employee.find({ $and: filter }).select('-private').sort({ name: 1 }).limit(2000).populate(withLogin);
    res.json({ success: true, data: data.map((e) => present(e, { withPrivate: false })) });
};

// @route   GET /api/admin/hr/employees/:id
const getEmployee = async (req, res) => {
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) return fail(res, 404, 'Employee not found');
    await employee.populate(withLogin);
    const own = String(employee.user?._id || '') === String(req.user._id);
    const open = own || req.hr.includes('sensitive');
    const documents = open ? await EmployeeDocument.find({ employee: employee._id }).select('-storedName').sort({ createdAt: -1 }) : null;
    const checklist = req.hr.includes('edit') && !own ? employee.checklist : null;
    res.json({ success: true, data: present(employee, { withPrivate: open }), documents, checklist, own });
};

// A login may only be connected to one record, and nobody connects their own.
const linkProblem = async (req, employee, userId) => {
    const next = userId || undefined;
    if (String(next || '') === String(employee.user || '')) return null;
    if (req.user.role !== 'super_admin' && [next, employee.user].some((id) => String(id || '') === String(req.user._id))) {
        return 'Ask a Super Admin to change the link to your own login';
    }
    // Whoever is linked can read the private details, so moving a link needs that permission.
    const hasPrivate = Object.values(employee.private || {}).some(Boolean) || await EmployeeDocument.exists({ employee: employee._id });
    if (hasPrivate && !req.hr.includes('sensitive')) return 'This record holds private details; only someone allowed to see them can change its login';
    if (next) {
        if (!mongoose.isValidObjectId(next) || !(await User.exists({ _id: next }))) return 'Choose a valid login';
        if (await Employee.exists({ user: next, _id: { $ne: employee._id } })) return 'That login already belongs to another employee';
    }
    employee.user = next;
    return null;
};

const assign = async (req, employee, body) => {
    FIELDS.forEach((key) => { if (body[key] !== undefined) employee[key] = body[key]; });
    if (!employee.branch || !(await hr.allBranches()).some((b) => String(b._id) === String(employee.branch))) return 'Choose a branch';
    if (req.hrScope === 'branch' && String(employee.branch) !== String(req.user.branch)) return 'You can only manage employees of your own branch';
    const badDate = ['joinedOn', 'exitedOn', 'probationEnds', 'dob'].find((k) => employee[k] && !hr.isDay(employee[k]));
    if (badDate) return 'Check the dates';
    if (body.user !== undefined) return linkProblem(req, employee, body.user);
    return null;
};

// @route   POST /api/admin/hr/employees
const createEmployee = async (req, res) => {
    const body = req.body || {};
    const employee = new Employee({ code: 'new' });
    const problem = await assign(req, employee, body);
    if (problem) return fail(res, 400, problem);
    await employee.validate();
    const [number] = await CrmCounter.reserve('employee', 'KG-EMP', 1);
    employee.code = number;
    employee.checklist = (await onboardingItems()).map((text) => ({ text }));
    await employee.save();
    await audit(req, 'create', 'employee', record(employee), diff({}, employee.toObject(), AUDITED));
    res.status(201).json({ success: true, data: present(employee, { withPrivate: false }) });
};

// @route   PATCH /api/admin/hr/employees/:id
const updateEmployee = async (req, res) => {
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) return fail(res, 404, 'Employee not found');
    const before = employee.toObject();
    const problem = await assign(req, employee, req.body || {});
    if (problem) return fail(res, 400, problem);
    if (employee.status !== 'exited') employee.loginClosed = false;
    await employee.save();
    const changes = diff(before, employee.toObject(), AUDITED);
    await audit(req, 'update', 'employee', record(employee), changes);
    await closeLogins();
    res.json({ success: true, data: present(employee, { withPrivate: false }) });
};

// @route   GET /api/admin/hr/employees/:id/private   (the full numbers)
const readPrivate = async (req, res) => {
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) return fail(res, 404, 'Employee not found');
    if (!hr.isSelf(req, employee) && !req.hr.includes('sensitive')) return fail(res, 403, 'You do not have permission for this action');
    await audit(req, 'view', 'private details', record(employee));
    res.json({ success: true, data: privateValues(employee) });
};

// @route   PUT /api/admin/hr/employees/:id/private
const savePrivate = async (req, res) => {
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) return fail(res, 404, 'Employee not found');
    if (!secrets.ready()) return fail(res, 503, 'Private details are switched off: DATA_KEY is not set on the server');
    const next = { ...(employee.private || {}) };
    const changed = PRIVATE_FIELDS.filter((key) => {
        const value = req.body?.[key];
        if (value === undefined) return false;
        next[key] = secrets.encrypt(String(value).trim().slice(0, 80));
        return true;
    });
    employee.private = next;
    employee.markModified('private');
    await employee.save();
    // The log says which fields changed, never their values.
    await audit(req, 'update', 'private details', record(employee), changed.map((field) => ({ field, from: '', to: 'changed' })));
    res.json({ success: true });
};

// @route   POST /api/admin/hr/employees/:id/documents
const addDocument = async (req, res) => {
    if (!req.file) return fail(res, 400, 'Choose a file');
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) {
        await drop(req.file.filename);
        return fail(res, 404, 'Employee not found');
    }
    const { type, title, expiresOn = '' } = req.body || {};
    const document = new EmployeeDocument({
        employee: employee._id, type, title, expiresOn, storedName: req.file.filename, originalName: req.file.originalname.slice(-150),
    });
    try {
        if (expiresOn && !hr.isDay(expiresOn)) throw Object.assign(new Error('date'), { name: 'ValidationError' });
        await document.save();
    } catch (err) {
        await drop(req.file.filename);
        throw err;
    }
    await audit(req, 'create', 'document', { id: document._id, label: `${employee.code} ${employee.name}: ${document.title}` });
    res.status(201).json({ success: true });
};

// The document and its employee, when this person may open it.
const findDocument = async (req) => {
    if (!mongoose.isValidObjectId(req.params.id)) return {};
    const document = await EmployeeDocument.findById(req.params.id);
    const employee = document && await hr.findEmployee(req, document.employee);
    if (!employee || (!hr.isSelf(req, employee) && !req.hr.includes('sensitive'))) return {};
    return { document, employee };
};

// @route   GET /api/admin/hr/documents/:id
const downloadDocument = async (req, res) => {
    const { document, employee } = await findDocument(req);
    if (!document) return fail(res, 404, 'Document not found');
    const file = path.resolve(HR_DIR, path.basename(document.storedName));
    if (!fs.existsSync(file)) return fail(res, 404, 'The file is missing on the server');
    if (!hr.isSelf(req, employee)) await audit(req, 'view', 'document', { id: document._id, label: `${employee.code} ${employee.name}: ${document.title}` });
    res.download(file, document.originalName);
};

// @route   DELETE /api/admin/hr/documents/:id
const deleteDocument = async (req, res) => {
    const { document, employee } = await findDocument(req);
    if (!document || !req.hr.includes('edit')) return fail(res, 404, 'Document not found');
    await document.deleteOne();
    await drop(document.storedName);
    await audit(req, 'delete', 'document', { id: document._id, label: `${employee.code} ${employee.name}: ${document.title}` });
    res.json({ success: true });
};

// @route   GET /api/admin/hr/expiring   (documents expired or expiring within 60 days)
const expiring = async (req, res) => {
    const employees = await Employee.find({ $and: [await hr.employeeFilter(req), { status: { $ne: 'exited' } }] }).select('name code');
    const byId = new Map(employees.map((e) => [String(e._id), e]));
    const today = new Date().toISOString().slice(0, 10);
    const documents = await EmployeeDocument.find({
        employee: { $in: [...byId.keys()] }, expiresOn: { $ne: '', $lte: hr.addDays(today, 60) },
    }).sort({ expiresOn: 1 }).lean();
    res.json({
        success: true,
        data: documents.map((d) => ({
            _id: d._id, title: d.title, type: d.type, expiresOn: d.expiresOn, expired: d.expiresOn < today,
            employee: { _id: d.employee, name: byId.get(String(d.employee)).name },
        })),
    });
};

// ---- Holidays and leave types ----
const listSetup = async (_req, res) => {
    const [holidays, types] = await Promise.all([Holiday.find().sort({ date: 1 }), LeaveType.find().sort({ name: 1 })]);
    res.json({ success: true, data: { holidays, types, onboarding: await onboardingItems(), offerTemplate: await offerTemplate(), ...(await namedLists()) } });
};

const addHoliday = async (req, res) => {
    const { branch, date, name } = req.body || {};
    if (!(await hr.allBranches()).some((b) => String(b._id) === String(branch))) return fail(res, 400, 'Choose a branch');
    if (!hr.isDay(date)) return fail(res, 400, 'Choose a date');
    if (await Holiday.exists({ branch, date })) return fail(res, 409, 'This branch already has a holiday on that date');
    const holiday = await Holiday.create({ branch, date, name });
    await audit(req, 'create', 'holiday', { id: holiday._id, label: `${date} ${holiday.name}` });
    res.status(201).json({ success: true, data: holiday });
};

const removeHoliday = async (req, res) => {
    const holiday = mongoose.isValidObjectId(req.params.id) ? await Holiday.findByIdAndDelete(req.params.id) : null;
    if (!holiday) return fail(res, 404, 'Holiday not found');
    await audit(req, 'delete', 'holiday', { id: holiday._id, label: `${holiday.date} ${holiday.name}` });
    res.json({ success: true });
};

// ---- Onboarding ----
// @route   PUT /api/admin/hr/onboarding   { items: [text] }
const saveOnboarding = async (req, res) => {
    if (!Array.isArray(req.body?.items)) return fail(res, 400, 'Send the list of steps');
    const items = [...new Set(req.body.items.map((t) => String(t).trim().slice(0, 200)).filter(Boolean))].slice(0, 40);
    await HrSettings.updateOne({ _id: 'hr' }, { onboarding: items }, { upsert: true });
    await audit(req, 'update', 'onboarding steps', { label: `${items.length} step(s)` });
    res.json({ success: true, data: items });
};

// @route   POST /api/admin/hr/employees/:id/checklist   { text }  or  { item, done }  or  { item, remove: true }
const updateChecklist = async (req, res) => {
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) return fail(res, 404, 'Employee not found');
    if (hr.isSelf(req, employee)) return fail(res, 403, 'Someone else keeps your checklist');
    const { text, item, done, remove } = req.body || {};
    if (text !== undefined) {
        if (!String(text).trim() || employee.checklist.length >= 40) return fail(res, 400, 'Enter a step (at most 40)');
        employee.checklist.push({ text });
    } else {
        const step = employee.checklist.id(item);
        if (!step) return fail(res, 404, 'Step not found');
        if (remove) step.deleteOne();
        else step.set({ done: Boolean(done), doneOn: done ? new Date().toISOString().slice(0, 10) : '', doneBy: done ? req.user.name : '' });
    }
    await employee.save();
    res.json({ success: true, data: employee.checklist });
};

// @route   PUT /api/admin/hr/offer-template   { text }
const saveOfferTemplate = async (req, res) => {
    const text = String(req.body?.text || '').trim();
    if (text.length > 8000) return fail(res, 400, 'The letter is too long');
    // An empty box brings back the starting wording.
    await HrSettings.updateOne({ _id: 'hr' }, text ? { offerTemplate: text } : { $unset: { offerTemplate: 1 } }, { upsert: true });
    await audit(req, 'update', 'offer letter wording', { label: 'HR settings' });
    res.json({ success: true, data: await offerTemplate() });
};

// The salary is typed on screen and never stored here.
// @route   GET /api/admin/hr/employees/:id/offer
const offerLetter = async (req, res) => {
    const employee = await hr.findEmployee(req, req.params.id);
    if (!employee) return fail(res, 404, 'Employee not found');
    await employee.populate('branch');
    const company = await Company.findOne({ branch: employee.branch?._id }).lean();
    res.json({
        success: true,
        data: {
            template: await offerTemplate(),
            values: {
                name: employee.name,
                designation: employee.designation || '',
                department: employee.department || '',
                branch: employee.branch?.name || '',
                joining_date: employee.joinedOn || '',
                company: company?.legalName || 'KAM Global',
                date: new Date().toISOString().slice(0, 10),
            },
        },
    });
};

// @route   PUT /api/admin/hr/lists   { departments: [text], designations: [text] }
const saveLists = async (req, res) => {
    const clean = (list) => [...new Set((Array.isArray(list) ? list : []).map((t) => String(t).trim().slice(0, 80)).filter(Boolean))].slice(0, 100);
    const lists = { departments: clean(req.body?.departments), designations: clean(req.body?.designations) };
    await HrSettings.updateOne({ _id: 'hr' }, lists, { upsert: true });
    await audit(req, 'update', 'departments and designations', { label: 'HR settings' });
    res.json({ success: true, data: lists });
};

// Starts an employee record from a hired application, so nothing is typed twice.
// @route   POST /api/admin/hr/employees/from-application/:id   { branch }
const fromApplication = async (req, res) => {
    const application = mongoose.isValidObjectId(req.params.id) ? await Application.findById(req.params.id) : null;
    if (!application) return fail(res, 404, 'Application not found');
    if (application.status !== 'hired') return fail(res, 400, 'Mark the application as hired first');
    const existing = await Employee.findOne({ application: application._id }).select('_id');
    if (existing) return res.json({ success: true, data: { _id: existing._id } });
    const employee = new Employee({ code: 'new', application: application._id });
    const problem = await assign(req, employee, {
        branch: req.body?.branch,
        name: [application.firstName, application.middleName, application.lastName].filter(Boolean).join(' '),
        personalEmail: application.email,
        phone: [application.countryCode, application.phone].filter(Boolean).join(' '),
        designation: application.position,
    });
    if (problem) return fail(res, 400, problem);
    await employee.validate();
    const [number] = await CrmCounter.reserve('employee', 'KG-EMP', 1);
    employee.code = number;
    employee.checklist = (await onboardingItems()).map((text) => ({ text }));
    await employee.save();
    await audit(req, 'create', 'employee', record(employee), diff({}, employee.toObject(), AUDITED));
    return res.status(201).json({ success: true, data: { _id: employee._id } });
};

// @route   GET /api/admin/hr/org
const orgChart = async (req, res) => {
    const employees = await Employee.find({ $and: [await hr.employeeFilter(req), { status: { $ne: 'exited' } }] })
        .select('name designation department branch user').sort({ name: 1 }).limit(2000).populate('user', 'reportsTo');
    res.json({
        success: true,
        data: employees.map((e) => ({
            _id: e._id, name: e.name, designation: e.designation, department: e.department, branch: e.branch,
            login: e.user?._id || null, manager: e.user?.reportsTo || null,
        })),
    });
};

const TYPE_FIELDS = ['name', 'branch', 'daysPerYear', 'paid', 'carryForwardMax', 'active'];
const saveLeaveType = async (req, res) => {
    let type = new LeaveType();
    if (req.params.id) {
        type = mongoose.isValidObjectId(req.params.id) ? await LeaveType.findById(req.params.id) : null;
        if (!type) return fail(res, 404, 'Leave type not found');
    }
    const before = type.toObject();
    TYPE_FIELDS.forEach((key) => { if (req.body?.[key] !== undefined) type[key] = req.body[key] === '' && key === 'branch' ? null : req.body[key]; });
    await type.save();
    await audit(req, req.params.id ? 'update' : 'create', 'leave type', { id: type._id, label: type.name },
        diff(req.params.id ? before : {}, type.toObject(), TYPE_FIELDS));
    res.status(req.params.id ? 200 : 201).json({ success: true, data: type });
};

module.exports = {
    HR_DIR, getMe, getMeta, listEmployees, getEmployee, createEmployee, updateEmployee, readPrivate, savePrivate,
    addDocument, downloadDocument, deleteDocument, expiring, listSetup, addHoliday, removeHoliday, saveLeaveType, saveOnboarding, updateChecklist, orgChart, saveOfferTemplate, offerLetter, saveLists, fromApplication,
};
