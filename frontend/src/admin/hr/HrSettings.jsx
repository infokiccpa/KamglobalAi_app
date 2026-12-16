import { useState } from 'react';
import { useAdminData } from '../useAdminData';
import { adminRequest, isSuperAdmin } from '../session';
import { PageTitle, Spinner, ErrorNote, Field } from '../AdminUi';
import ModuleAccess from '../core/ModuleAccess';
import { HR, showDay } from './shared';

const BLANK_TYPE = { name: '', branch: '', daysPerYear: 0, carryForwardMax: 0, paid: true };

const HrSettings = ({ user }) => {
    const { data, error, stale, reload } = useAdminData(`${HR}/setup`);
    const branches = useAdminData(`${HR}/meta`).data?.data?.branches || [];
    const view = (data || stale)?.data;
    const [type, setType] = useState(BLANK_TYPE);
    const [holiday, setHoliday] = useState({ branch: '', date: '', name: '' });
    const [actionError, setActionError] = useState('');
    // Null until edited, so the saved list shows.
    const [steps, setSteps] = useState(null);
    const [stepsSaved, setStepsSaved] = useState(false);
    const [letter, setLetter] = useState(null);
    const [lists, setLists] = useState({});
    const [listsSaved, setListsSaved] = useState(false);
    const [letterSaved, setLetterSaved] = useState(false);
    const branchName = (id) => branches.find((b) => b._id === id)?.name || 'All branches';
    const setT = (key) => (e) => setType((t) => ({ ...t, [key]: e.target.value }));
    const setH = (key) => (e) => setHoliday((h) => ({ ...h, [key]: e.target.value }));

    const send = async (path, options) => {
        setActionError('');
        try {
            await adminRequest(`${HR}${path}`, options);
            reload();
            return true;
        } catch (err) {
            setActionError(err.message);
            return false;
        }
    };

    const saveType = async (e) => {
        e.preventDefault();
        if (await send(type._id ? `/leave-types/${type._id}` : '/leave-types', { method: type._id ? 'PATCH' : 'POST', body: type })) setType(BLANK_TYPE);
    };

    const addHoliday = async (e) => {
        e.preventDefault();
        if (await send('/holidays', { body: holiday })) setHoliday((h) => ({ branch: h.branch, date: '', name: '' }));
    };

    const saveSteps = async (e) => {
        e.preventDefault();
        if (await send('/onboarding', { method: 'PUT', body: { items: (steps ?? view.onboarding.join('\n')).split('\n') } })) {
            setSteps(null);
            setStepsSaved(true);
        }
    };

    const saveLetter = async (e) => {
        e.preventDefault();
        if (await send('/offer-template', { method: 'PUT', body: { text: letter ?? view.offerTemplate } })) {
            setLetter(null);
            setLetterSaved(true);
        }
    };

    const listText = (key) => lists[key] ?? (view?.[key] || []).join('\n');
    const saveLists = async (e) => {
        e.preventDefault();
        const body = { departments: listText('departments').split('\n'), designations: listText('designations').split('\n') };
        if (await send('/lists', { method: 'PUT', body })) {
            setLists({});
            setListsSaved(true);
        }
    };

    const branchOptions = branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>);

    return (
        <>
            <PageTitle title="HR settings" sub="Leave types, holidays and who may manage HR." />
            {isSuperAdmin(user) && (
                <ModuleAccess
                    module="hrm"
                    ariaName="HR"
                    title="Who can manage HR"
                    help="Everyone with an employee record can see their own attendance, leave and documents. These ticks are for seeing or managing other people. Create new roles under “CRM settings”."
                    permissionLabels={{ view: 'View', edit: 'Add and edit', approve: 'Approve', sensitive: 'Bank, ID and documents' }}
                    scopeLabels={{ own: 'Only themselves', team: 'Their team', branch: 'Their branch', all: 'Everyone' }}
                    scopeTitle="Which employees"
                />
            )}
            <ErrorNote>{error || actionError}</ErrorNote>
            {!view ? <Spinner /> : (
                <>
                    <form className="adm-card adm-form" onSubmit={saveType}>
                        <h2>Leave types</h2>
                        <p className="adm-muted">Set the days your policy and local law give. Nothing is filled in for you.</p>
                        {view.types.length > 0 && (
                            <div className="adm-table-wrap">
                                <table className="adm-table">
                                    <thead><tr><th scope="col">Type</th><th scope="col">Branch</th><th scope="col">Days a year</th><th scope="col">Carry over</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                                    <tbody>
                                        {view.types.map((t) => (
                                            <tr key={t._id}>
                                                <td className="adm-strong">{t.name}{!t.paid && ' (unpaid)'}{!t.active && ' – off'}</td>
                                                <td>{branchName(t.branch)}</td>
                                                <td>{t.paid ? t.daysPerYear : 'No limit'}</td>
                                                <td>{t.carryForwardMax}</td>
                                                <td className="adm-actions">
                                                    <button type="button" onClick={() => setType({ ...t, branch: t.branch || '' })}>Edit</button>
                                                    <button type="button" onClick={() => send(`/leave-types/${t._id}`, { method: 'PATCH', body: { active: !t.active } })}>{t.active ? 'Turn off' : 'Turn on'}</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        <div className="adm-grid">
                            <Field label="Name *"><input required maxLength={60} value={type.name} onChange={setT('name')} /></Field>
                            <Field label="Branch"><select value={type.branch} onChange={setT('branch')}><option value="">All branches</option>{branchOptions}</select></Field>
                            <Field label="Days a year"><input type="number" min="0" max="366" step="0.5" value={type.daysPerYear} onChange={setT('daysPerYear')} /></Field>
                            <Field label="Unused days that carry over (maximum)"><input type="number" min="0" max="366" step="0.5" value={type.carryForwardMax} onChange={setT('carryForwardMax')} /></Field>
                        </div>
                        <label className="crm-check"><input type="checkbox" checked={type.paid} onChange={(e) => setType((t) => ({ ...t, paid: e.target.checked }))} /> Paid leave (limited by the balance)</label>
                        <div className="adm-form-actions">
                            <button type="submit" className="adm-btn adm-btn--primary">{type._id ? 'Save leave type' : 'Add leave type'}</button>
                            {type._id && <button type="button" className="adm-btn" onClick={() => setType(BLANK_TYPE)}>Cancel</button>}
                        </div>
                    </form>

                    <form className="adm-card adm-form" onSubmit={addHoliday}>
                        <h2>Holidays</h2>
                        {view.holidays.length > 0 && (
                            <div className="adm-table-wrap">
                                <table className="adm-table">
                                    <thead><tr><th scope="col">Date</th><th scope="col">Holiday</th><th scope="col">Branch</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                                    <tbody>
                                        {view.holidays.map((h) => (
                                            <tr key={h._id}>
                                                <td>{showDay(h.date)}</td>
                                                <td>{h.name}</td>
                                                <td>{branchName(h.branch)}</td>
                                                <td className="adm-actions"><button type="button" className="adm-danger" onClick={() => window.confirm(`Remove ${h.name}?`) && send(`/holidays/${h._id}`, { method: 'DELETE' })}>Remove</button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        <div className="adm-grid">
                            <Field label="Branch *"><select required value={holiday.branch} onChange={setH('branch')}><option value="">Choose…</option>{branchOptions}</select></Field>
                            <Field label="Date *"><input type="date" required value={holiday.date} onChange={setH('date')} /></Field>
                            <Field label="Holiday name *"><input required maxLength={80} value={holiday.name} onChange={setH('name')} /></Field>
                        </div>
                        <div className="adm-form-actions">
                            <button type="submit" className="adm-btn adm-btn--primary">Add holiday</button>
                        </div>
                    </form>

                    <form className="adm-card adm-form" onSubmit={saveLists}>
                        <h2>Departments and designations</h2>
                        <p className="adm-muted">Offered as suggestions on the employee form. One per line.</p>
                        <div className="adm-grid">
                            {[['departments', 'Departments'], ['designations', 'Designations']].map(([key, title]) => (
                                <Field key={key} label={title}>
                                    <textarea rows={6} value={listText(key)} onChange={(e) => { setLists((l) => ({ ...l, [key]: e.target.value })); setListsSaved(false); }} />
                                </Field>
                            ))}
                        </div>
                        {listsSaved && <p className="adm-success" role="status">Lists saved.</p>}
                        <div className="adm-form-actions">
                            <button type="submit" className="adm-btn adm-btn--primary">Save lists</button>
                        </div>
                    </form>

                    <form className="adm-card adm-form" onSubmit={saveSteps}>
                        <h2>Onboarding checklist</h2>
                        <Field label="Steps for a new employee, one per line" hint="Copied to each employee added from now on. Existing checklists do not change." full>
                            <textarea rows={8} value={steps ?? view.onboarding.join('\n')} onChange={(e) => { setSteps(e.target.value); setStepsSaved(false); }} />
                        </Field>
                        {stepsSaved && <p className="adm-success" role="status">Checklist saved.</p>}
                        <div className="adm-form-actions">
                            <button type="submit" className="adm-btn adm-btn--primary">Save checklist</button>
                        </div>
                    </form>

                    <form className="adm-card adm-form" onSubmit={saveLetter}>
                        <h2>Offer letter wording</h2>
                        <Field label="Standard letter" hint="Filled in for each person: {name} {designation} {department} {branch} {joining_date} {salary} {company} {date}. Have the wording checked before you use it. Save it empty to get the starting text back." full>
                            <textarea rows={14} maxLength={8000} value={letter ?? view.offerTemplate} onChange={(e) => { setLetter(e.target.value); setLetterSaved(false); }} />
                        </Field>
                        {letterSaved && <p className="adm-success" role="status">Letter saved.</p>}
                        <div className="adm-form-actions">
                            <button type="submit" className="adm-btn adm-btn--primary">Save letter</button>
                        </div>
                    </form>
                </>
            )}
        </>
    );
};

export default HrSettings;
