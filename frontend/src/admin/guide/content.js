// The user manual. One entry for each sidebar page, keyed by its address, plus the pages reached from them.
// Every sidebar page must have an entry: `npm run check:guide` in the frontend folder fails when one is missing.
// "who" describes the built-in roles. A Super Admin can change what a role may do, so the guide also
// shows each person what their own sign-in can open.

export const ACTIONS = {
    crm: { name: 'CRM', view: 'See leads, deals, contracts and follow-ups', edit: 'Add and change leads, activity, deals and contracts', delete: 'Delete leads and deals', export: 'Download lists as CSV' },
    hrm: { name: 'HR', view: 'See employee records, attendance and leave', edit: 'Add and change employees, attendance, leave, shifts and other HR records', approve: 'Decide leave, attendance corrections, overtime and expense claims', sensitive: 'Open private records: bank and ID details, tax proofs, warnings, exits and renewals' },
    fin: { name: 'Finance', view: 'See invoices, bills, parties, reports and the bank page', edit: 'Create and change quotes, invoices, bills, payments, advances, budgets and assets', approve: 'Approve large vendor bills and change Finance settings', export: 'Download the books and journal files' },
    pay: { name: 'Payroll', view: 'See payroll runs and payslips', edit: 'Set salaries and rules, record loans, prepare a month', approve: 'Approve a month. It must be someone other than the person who prepared it' },
    audit: { name: 'Audit log', view: 'Read the record of who changed what' },
};

export const WEBSITE_AREAS = [
    ['jobs', 'Job openings'], ['applications', 'Applications'], ['enquiries', 'Enquiries'], ['resources', 'Website content (site, resources, articles, ads)'],
];

export const ROLE_TABLE = [
    ['Super Admin', 'Everything, in every branch. Creates users, roles and branches. Cannot be locked out.'],
    ['Admin', 'Website, recruitment and CRM in full; HR view, edit and approve (no private records); Finance view and export; Audit log. No Payroll.'],
    ['HR', 'HR in full including private records; Payroll view and edit; recruitment and job openings in full; enquiries to read.'],
    ['Recruiter', 'Job openings, applications and enquiries in full; HR view and edit (needed to hire into an employee record).'],
    ['Department Manager', 'Their team only: CRM view, HR view and approve (leave, overtime, claims). Can ask for hiring and reads job openings, applications and enquiries.'],
    ['Sales', 'CRM view, edit and export on their own leads only; enquiries in full; job openings to read.'],
    ['Marketing', 'Website content in full (site content, resources, articles, ads); enquiries and job openings to read.'],
    ['Finance Manager', 'Finance in full; CRM view; Payroll view and approve.'],
    ['Accountant', 'Finance view, edit and export; Payroll view.'],
    ['Viewer', 'Read-only: CRM view and the website areas to read.'],
    ['Employee', 'Self service only: My HR, timesheets, overtime, letters, policies, tax declaration, skills, feedback, helpdesk, reviews and training.'],
    ['Custom roles', 'Created by the Super Admin under Users & access. They get exactly the module permissions chosen for them.'],
];

export const START = [
    { id: 'signin', title: 'Signing in and out', steps: [
        'Open the sign-in page at /login on the company website and enter your email and password.',
        'After signing in you land on your own dashboard at /your-role/dashboard. Every page address starts with your role, for example /sales/crm/leads. Another role’s address sends you back to your own.',
        'Forgot your password? Use “Forgot password” on the sign-in page. A reset link is emailed to you.',
        'If a page asks you to sign in again, your session ended. Sign in and you return to the page you wanted.',
        'Sign out from the bottom of the left menu.',
    ] },
    { id: 'first', title: 'Your first sign-in', steps: [
        'A Super Admin creates your account and chooses your role. You get a welcome email with the sign-in link.',
        'Open My profile and change your password to one only you know.',
        'If your company requires two-step sign-in, you are taken to My profile until you switch it on with an authenticator app. Keep the backup codes somewhere safe.',
        'Add your photo and contact details in My profile.',
    ] },
    { id: 'menu', title: 'Finding your way around', steps: [
        'The left menu shows only what your role may open. If a colleague has a page you do not, that is by design, not a fault.',
        'The menu groups are My work, CRM, HR & payroll, Finance, Recruitment, Website and Administration. Click a group to open or close it.',
        'The search box at the top finds people, leads, candidates and documents you are allowed to see.',
        'The bell at the top shows what needs you, such as approvals waiting and reminders. Click an item to go straight to it.',
        'On a phone, open the menu with the button at the top left.',
    ] },
    { id: 'branches', title: 'Branches and currencies', steps: [
        'The company runs from more than one office. Each branch has its own currency, time zone and weekly off. Money is shown in the branch’s own currency and is never added across currencies.',
        'Depending on your role you see one branch or all of them. Where a page has a branch filter, choose the branch there.',
    ] },
    { id: 'levels', title: 'What “view, edit, approve…” mean', steps: [
        'Each module (CRM, HR, Finance, Payroll, Audit) gives a role some actions: view, edit, approve, export, delete or sensitive. “Your access” at the top of this guide lists what you hold.',
        'Scope says whose records you see: own (only yours), team (you and everyone who reports to you), branch, or all.',
        'Nobody approves their own work. A leave request, claim or payroll month you prepared must be decided by someone else.',
    ] },
];

export const FLOWS = [
    ['Lead to money', ['Add the company as a Lead (CRM > Leads).', 'Log calls and meetings under Activity and set the next follow-up.', 'When it is won, create a Deal and a Contract from the lead page.', 'Raise a quote or invoice from Finance > Quotes & invoices. You can link it to the contract.', 'Record payments against the invoice. The books and Sales targets update by themselves.']],
    ['Hiring to payroll', ['A Department Manager or HR files a Hiring request. When approved it opens a draft Job opening.', 'Publish the job. Candidates apply on the website; Recruiters can also add or import candidates.', 'Move candidates on the Hiring board, schedule interviews, collect feedback and prepare an Offer.', 'When the candidate is Hired, create the Employee record from the candidate page.', 'In Payroll > Salaries and rules give the person a salary. Their attendance, leave, loans and approved claims then feed the monthly payroll.']],
    ['Expense claim to salary', ['An employee files a claim under My HR with the bill.', 'The manager (or HR) approves it under Approvals.', 'Finance reimburses it from Finance > Expense claims or, if it is in the payroll currency, it is added to the next payroll as a reimbursement.', 'A claim cannot be paid twice.']],
    ['A month of payroll', ['Make sure attendance, leave and overtime for the month are approved.', 'Payroll > Start a month, then “Work out payroll”.', 'Check the lines, add one-off lines if needed, and save.', 'A second person approves the month. Loans, claims and deductions are settled when it is approved.', 'Download the bank file, pay, and press “Mark as paid”.']],
    ['Someone leaves', ['HR > Exits > Start an exit with the dates.', 'Work through the clearance list (assets, access, dues).', 'Check the final settlement. Loans still owed are recovered here; pending claims must be decided first.', 'Close the exit, then enter the date the settlement was paid.']],
];

export const FAQ = [
    ['I cannot see a page my colleague uses.', 'Your role does not include it. Ask a Super Admin to change your role or permissions under Users & access.'],
    ['It says I cannot approve my own request.', 'This is the rule for leave, claims, overtime, bills and payroll. Another person with approval rights has to decide it.'],
    ['I forgot my password.', 'Use “Forgot password” on the /login page. If the email does not come, ask a Super Admin to reset your password.'],
    ['Why are amounts in different currencies shown separately?', 'Each branch works in its own currency. Totals are never added across currencies, so no figure is wrongly converted.'],
    ['A figure on the dashboard does not match a page.', 'Dashboards show your own scope and the current period. Check the date range and branch filter on the page.'],
    ['Can I undo a change?', 'Most records can be edited again. Issued invoices are corrected with a credit note, not deleted. The Audit log keeps a permanent record of what changed.'],
    ['Who can see my salary or my warnings?', 'Salary only to people with Payroll access. Warnings, tax proofs and exit records only to HR with private-records rights, and to you for your own.'],
    ['The AI résumé score is missing.', 'The analyzer stays off until a Super Admin adds the AI key and the applicant-notice switch on the server. It is advice only and never moves a candidate.'],
];

// Sidebar pages, keyed by address.
export const GUIDE = {
    '/admin': {
        what: 'Your home page: what is waiting for you and how things stand today, drawn only from what you may see.',
        how: ['Cards and charts are grouped: My work, Sales, People, Money, Recruitment and website, System, and Announcements.', 'Click a card or chart to open the page behind it.', 'Charts such as “Applications by status” or “Age of money to receive” appear only if your role holds that module.'],
        who: 'Everyone. What it shows depends on your role.',
    },
    '/admin/me': {
        what: 'Your own HR page: check in, leave, attendance, expense claims, payslips and documents.',
        how: ['Check in when you start and check out when you finish. If your branch limits check-in to the office, it only works from there.', 'Apply for leave: choose the type and dates. Your manager decides it; your balance is shown for each type.', 'Ask for an attendance correction if you forgot to check in or out.', 'Claim an expense with the amount, category and the bill. It goes to your manager.', 'Open My payslips for each approved month and “My yearly pay and tax” for your annual statement.', 'See your coming holidays and your profile details.'],
        who: 'Anyone whose login is linked to an employee record, whatever their role.',
        tips: ['If this page is missing, your login is not linked to an employee record. Ask HR.'],
    },
    '/admin/interviews': {
        what: 'Candidates you are on the interview panel for, and the feedback you owe.',
        how: ['Open a candidate to read their résumé and details.', 'After the interview give your rating for skills, communication and culture, say whether you recommend them, and write comments.', 'You see other panel members’ feedback only after you give yours.'],
        who: 'Anyone named on an interview panel.',
    },
    '/admin/referrals': {
        what: 'Refer someone you know for an open job.',
        how: ['Choose an open job, then enter the person’s name, contact, résumé and how you know them.', 'You then see only a simple status of your referral: received, in process, hired, or not going ahead. You never see notes or salary.', 'The candidate is marked as a referral from you in recruitment reports.'],
        who: 'Everyone who can sign in.',
        tips: ['Any referral bonus is handled outside this page.'],
    },
    '/admin/announcements': {
        what: 'Company notices for everyone, or for one branch.',
        how: ['Everyone reads the list. Notices also show on the dashboard.', 'To post: New announcement, write the title and message, choose all branches or one, and publish.', 'Edit or remove a notice when it is no longer needed.'],
        who: 'Everyone reads. Posting is for Super Admin, Admin and anyone with HR edit rights.',
    },
    '/admin/timesheets': {
        what: 'Hours worked by project. Approved billable hours can be turned into an invoice.',
        how: ['Add my hours: pick the date, project and hours, and say whether they are billable.', 'A manager or HR approves the hours.', 'Finance can use “Invoice approved hours” to bill a customer for approved billable hours.', 'Approved hours also show in Finance reports > Profit by project.'],
        who: 'Employees file their own; managers and HR approve; people with Finance edit invoice the hours.',
    },
    '/admin/overtime': {
        what: 'Extra hours, paid with salary or taken later as a day off.',
        how: ['File overtime with the date, hours and reason, and choose pay or a day off later.', 'The manager approves each one under “Waiting for you”.', 'Approved overtime that is paid flows into that month’s payroll.'],
        who: 'Employees file; managers and HR decide.',
    },
    '/admin/hr/letters': {
        what: 'Ask HR for a salary certificate, experience letter or address proof.',
        how: ['Press Ask for a letter and choose the type.', 'HR prepares it. When it is ready, open it from the list and print or save it.', 'HR sees all requests and writes the letters, using the wording set in HR settings.'],
        who: 'Employees ask; HR issues.',
    },
    '/admin/hr/policies': {
        what: 'Company policies to read and confirm you have read.',
        how: ['Open a policy, read it, and acknowledge it.', 'HR adds or updates policies and can see who has not yet acknowledged.'],
        who: 'Everyone reads and acknowledges; HR maintains the policies.',
    },
    '/admin/hr/declarations': {
        what: 'India tax declaration: list your investments and expenses with proof so tax is not over-deducted from salary.',
        how: ['Open My declaration for the year, add each item with its section, description and amount, and attach proof.', 'Submit it. HR checks each item and verifies or rejects it.', 'Verified items reduce the tax withheld in payroll.', 'HR sees “Declarations to check”. Nobody else, including your manager, can see them.'],
        who: 'Employees fill their own. Checking needs HR approve plus private-records rights.',
    },
    '/admin/hr/skills': {
        what: 'Who is good at what, on a scale of 0 to 5.',
        how: ['Add a skill and rate yourself from 0 to 5.', 'A manager or HR adds their own rating beside yours.'],
        who: 'Employees rate themselves; managers and HR add their rating.',
    },
    '/admin/hr/feedback': {
        what: '360° feedback about a person from their manager, peers and team.',
        how: ['HR starts a feedback round for a person and chooses who answers.', 'If you are asked, it shows under “Waiting for you”. Answer each question.', 'The person sees only group averages, never who said what.'],
        who: 'HR starts rounds; chosen people answer; the person sees the averages.',
    },
    '/admin/hr/helpdesk': {
        what: 'Ask HR a question or raise a concern.',
        how: ['Raise a case: choose the type and write the details.', 'HR replies on the case and changes its status until it is closed.', 'Complaints about a person are confidential by default: only HR with private-records rights and you can see them.'],
        who: 'Everyone raises cases; HR handles them.',
    },
    '/admin/hr/warnings': {
        what: 'Warnings and disciplinary records.',
        how: ['HR adds a record with the person, type, date and details.', 'The employee concerned can read their own records here; nobody else can.'],
        who: 'HR with private-records rights add and see all. Employees see only their own.',
    },
    '/admin/reviews': {
        what: 'Performance reviews and goals.',
        how: ['HR or a manager uses Start a review for a person and a period.', 'The employee rates first, then the manager.', 'Goals are set and followed on the review.'],
        who: 'Employees see their own; managers their team; HR all.',
    },
    '/admin/training': {
        what: 'Courses, who attended and for how long.',
        how: ['Add a training with its name, date, duration and the people who attended.', 'Employees see their own training; coming training also shows on the dashboard.'],
        who: 'HR adds and manages; employees see their own.',
    },

    '/admin/crm': {
        what: 'Sales pipeline and results at a glance.',
        how: ['Pick the date range. Dates filter by when the lead or deal was created.', 'Read the stages, annual contract value (ACV) and the breakdowns by lead status, owner, source and country.'],
        who: 'Anyone with CRM view. You see your own leads, your team’s, or all, according to your scope.',
    },
    '/admin/crm/leads': {
        what: 'Every company you are selling to, with contacts and history.',
        how: ['Add a lead with the company, contact details, source, owner and status.', 'Search and filter by status, owner, source, country or follow-up.', 'Import many leads from a spreadsheet. Rows that fail are listed so you can download and fix them.', 'Open a lead to add activity (calls, meetings, notes), more contacts, the next follow-up, and a Deal.', 'Export the list as CSV if you have export rights.'],
        who: 'CRM view to see, edit to add and change, delete to remove, export to download. Sales sees only their own leads.',
    },
    '/admin/crm/pipeline': {
        what: 'Leads by stage.',
        how: ['Move a lead to another stage to show progress.', 'Filter by owner to see one person’s pipeline.'],
        who: 'CRM view to see; edit to move leads.',
    },
    '/admin/crm/followups': {
        what: 'Leads whose next follow-up is due.',
        how: ['Choose Overdue or Upcoming.', 'Open a lead, log what happened and set the next date so it drops off this list.'],
        who: 'CRM view.',
    },
    '/admin/crm/deals': {
        what: 'Contracts created from won leads. ACV is the yearly value; one-time work has none.',
        how: ['Create a deal from the lead page once the work is agreed.', 'Filter and open a deal here to change it.'],
        who: 'CRM view; edit to change.',
    },
    '/admin/crm/contracts': {
        what: 'Customer contracts with their value and what has been invoiced.',
        how: ['Add a contract from the company’s lead page.', 'The Invoiced column shows how much has been billed against it. Link an invoice to the contract when you create the invoice.'],
        who: 'CRM view; edit to add and change.',
    },
    '/admin/crm/targets': {
        what: 'Monthly sales targets against the value of deals created.',
        how: ['Set a target for a person and month.', 'The page compares it to the value of deals created in the month and shows what has been invoiced to their customers.'],
        who: 'CRM view. Sales sees only their own.',
    },
    '/admin/crm/settings': {
        what: 'Who can use the CRM, and the values offered in its dropdown lists.',
        how: ['Under “Who can use the CRM” choose actions and scope for each role.', 'Under “Dropdown lists” edit the lists. Changes show everywhere at once.'],
        who: 'Super Admin only.',
    },

    '/admin/hr/employees': {
        what: 'The people you employ. A login account is optional and only needed for self service.',
        how: ['Add an employee with name, branch, department, designation, joining date, manager and pay currency.', 'Import many employees from a spreadsheet.', 'Open a person to see their profile, documents, attendance, leave, assets and onboarding checklist.', 'The banner “Documents expired or expiring within 60 days” lists what needs renewing.', 'Bank and identity details are visible only with private-records rights.'],
        who: 'HR view to see, edit to change. Managers see their team only.',
    },
    '/admin/hr/org': {
        what: 'Who reports to whom.',
        how: ['Read the tree to see teams and managers.', 'To change a reporting line a Super Admin sets “Reports to” under Users & access.'],
        who: 'HR view.',
    },
    '/admin/hr/approvals': {
        what: 'Leave, attendance corrections, overtime and expense claims waiting for your decision.',
        how: ['Open a section, read the request and approve or reject it.', 'Your own requests are decided by someone else and do not appear here.', 'Managers see their team; HR sees everyone in scope.'],
        who: 'Needs HR approve.',
    },
    '/admin/hr/attendance': {
        what: 'The attendance register for a month.',
        how: ['Choose the month and branch to see each person’s days.', 'Import from an attendance machine file if your office uses one.', 'Correct a day when a request is approved.'],
        who: 'HR view; edit to change.',
    },
    '/admin/pay': {
        what: 'Monthly payroll for each branch.',
        how: ['Start a month, then “Work out payroll”. It picks up salary, attendance, approved overtime, loans, approved claims and tax.', 'Open the run to check each person’s lines. Add one-off lines and save, then work it out again if needed.', 'A different person with approve rights presses Approve. One person cannot both prepare and approve.', 'After approval download the Bank file (CSV) and the Register (CSV), pay the salaries, then Mark as paid.', 'Delete a draft or Cancel a run only before it is approved.', 'Links on this page open Salaries and rules and Loans and advances.'],
        who: 'Payroll view to see; edit to prepare; approve to approve. HR prepares and the Finance Manager approves by default.',
        tips: ['Have your CA confirm the rules and formats before the first real run.'],
    },
    '/admin/pay/statutory': {
        what: 'What each payroll rule withheld, person by person, from approved months.',
        how: ['Choose the period and the rule.', 'Download the file for your CA, or use it to prepare challans and returns.', 'Open a person to print their yearly pay and tax statement.'],
        who: 'Payroll view.',
    },
    '/admin/hr/shifts': {
        what: 'Day, night and rotating shifts, days off, and what counts as late.',
        how: ['Add a shift with its times and what counts as late.', 'Use the Roster to give each person a shift.'],
        who: 'HR view; edit to change.',
    },
    '/admin/hr/manpower': {
        what: 'Planned against actual headcount by branch and department.',
        how: ['Set the planned headcount for each department.', 'The page shows actual people against the plan, so you can see where to hire.'],
        who: 'HR view; edit to set the plan.',
    },
    '/admin/hr/probation': {
        what: 'People still on probation, soonest first.',
        how: ['Open a person and confirm them or extend the period.'],
        who: 'HR view; edit to confirm or extend.',
    },
    '/admin/hr/renewals': {
        what: 'Passports, IDs, visas and contracts that have expired or expire within six months.',
        how: ['Review the list and open the employee to upload a renewed document and its new date.'],
        who: 'HR with private-records rights.',
    },
    '/admin/hr/assets': {
        what: 'Laptops, phones, access cards: who has what.',
        how: ['Add an asset with a tag, type and branch.', 'Issue it to an employee and mark it returned later.', 'The same tag can be a fixed asset in Finance. An asset still issued blocks its disposal there.'],
        who: 'HR view; edit to change.',
    },
    '/admin/hr/exits': {
        what: 'Notice, clearance and final settlement for people who leave.',
        how: ['Start an exit with the type and dates.', 'Tick the Clearance items as each is done.', 'Fill the Final settlement lines. Loans still owed must be recovered; pending claims must be decided first.', 'Close the exit. After the money is paid, enter the “Settlement paid” date so the books show it.'],
        who: 'HR with private-records rights.',
    },
    '/admin/hr/settings': {
        what: 'Leave types, holidays, departments, offer letter wording, the onboarding checklist and who may manage HR.',
        how: ['Edit each list and save.', 'Under “Who can manage HR” choose actions and scope per role.'],
        who: 'HR edit rights.',
    },

    '/admin/fin': {
        what: 'Money at a glance for the branch: what is owed to you, what you owe, and what is overdue.',
        how: ['Each currency is totalled on its own.', 'Read “Age of money to receive” and “Overdue invoices”.', '“Registers for your CA” gives the files your accountant needs.'],
        who: 'Finance view.',
    },
    '/admin/fin/documents': {
        what: 'Quotes, invoices, credit notes and other sales documents.',
        how: ['New document: choose the type, customer, lines, tax and due date. A draft gets its number when it is issued.', 'Link it to a project or a customer contract if you track those.', 'Open a document to issue it, record payments, download the PDF and email it. An issued invoice that was wrong is corrected with a credit note. A payment recorded by mistake can be voided by a Finance approver; it stays in the records marked as voided.', 'On an invoice you can also make it repeat, show a QR code, and (for India) prepare the e-invoice details.', 'Exchange rates can be set for foreign-currency documents.'],
        who: 'Finance view to read; edit to create and issue.',
    },
    '/admin/fin/parties': {
        what: 'Customers and vendors.',
        how: ['Add a party with its names, tax numbers, address and terms. You can email a statement.', 'Import customers and vendors, and unpaid invoices from before you started, from a spreadsheet.', 'Open a party to see its balance.'],
        who: 'Finance view; edit to change.',
    },
    '/admin/fin/bills': {
        what: 'What you owe vendors, and what has been paid.',
        how: ['Enter a vendor bill with the vendor, lines, tax and date. Add a project if you track profit by project.', 'A bill above the approval limit in Finance settings needs a Finance approver.', 'Record payment, including any TDS deducted.', 'A debit note reduces a bill for returns or errors.'],
        who: 'Finance view to read; edit to enter; approve to approve large bills.',
    },
    '/admin/fin/advances': {
        what: 'Money received or paid ahead of an invoice or bill.',
        how: ['Record an advance from a customer or to a vendor.', 'Later, set the advance off against an invoice or bill.'],
        who: 'Finance view; edit to record.',
    },
    '/admin/fin/claims': {
        what: 'Expense claims from employees.',
        how: ['Employees claim under My HR. Nobody approves or pays their own.', 'After approval, Finance reimburses it and records how it was paid. A claim in the payroll currency can be added to the next payroll instead.', 'A claim already in an approved payroll cannot be paid here.'],
        who: 'Finance view; edit to reimburse.',
    },
    '/admin/fin/bank': {
        what: 'Bank reconciliation: check the statement against the money recorded.',
        how: ['Import a statement. Lines are matched to recorded payments.', 'Match the rest by hand, or add a rule so repeated lines are recognised.', 'The list “Recorded here, not yet seen on a statement” shows what is missing from the bank.'],
        who: 'Finance view; edit to match and add rules.',
    },
    '/admin/fin/budgets': {
        what: 'Spending against budget by category.',
        how: ['Set a budget for a category and period.', 'Spend is taken from approved claims and vendor bills of the same category.'],
        who: 'Finance view; edit to set.',
    },
    '/admin/fin/reports': {
        what: 'Statements, ageing, GST, TDS and profit by project.',
        how: ['Statement: a customer or vendor statement for a period.', 'Who owes what, by age: receivables and payables by overdue band.', 'GST working summary: tax by type and rate, and HSN/SAC codes.', 'TDS: deducted by customers and from vendors. Record a deposit when you pay it to the government.', 'Profit by project: income, cost and approved timesheet hours per project.', 'These are working summaries for your CA. Rates and formats are confirmed by your CA, not set by the software.'],
        who: 'Finance view.',
    },
    '/admin/fin/assets': {
        what: 'Equipment and other fixed assets, with monthly depreciation posted to the books.',
        how: ['Add an asset with its cost, date, life and depreciation method.', 'The Depreciation plan shows each month and posts it to the books.', 'Dispose of an asset when sold or scrapped. An asset still issued to an employee in HR must be returned first.'],
        who: 'Finance view; edit to change.',
    },
    '/admin/fin/books': {
        what: 'The books: journal, trial balance and balance sheet, worked out from invoices, bills, claims, payments and payroll.',
        how: ['Choose the period and branch.', 'Read the Trial balance and the Balance sheet. Open a journal entry to see its lines.', 'Have your CA confirm the treatment before relying on it.'],
        who: 'Finance with export rights.',
    },
    '/admin/fin/settings': {
        what: 'Company details, tax rates, numbering and who may use Finance.',
        how: ['Fill in the company name, address and tax numbers. Invoices need them.', 'Set tax rates, numbering, the bill approval limit and the exchange gain/loss switch.', 'Edit the lists of expense categories, payment methods and TDS sections.', 'Under “Who can use Finance” set actions and scope per role.', 'The year-end card closes a year.'],
        who: 'Finance approve rights.',
    },

    '/admin/jobs': {
        what: 'Job openings shown on the website.',
        how: ['New job: title, location, experience, requirements, description, the documents candidates must upload, and screening questions.', 'Published shows on the website, Draft stays private, Closed hides it. You can set a publish and a closing date.', 'The requirements you write here are what the AI résumé analysis matches against.'],
        who: 'Job openings view to read; write to create and change (Admin, HR, Recruiter).',
    },
    '/admin/applications': {
        what: 'Everyone who applied or was added, with their details and résumé.',
        how: ['Search by name, email, phone, role, skill, tag or ID. Filter by status, source, board and job.', 'Add candidate, import many from a spreadsheet, or Export CSV.', 'Tick several people to move them, tag them or email them together.', 'Open a candidate to read details and documents, change status, schedule interviews, add notes, prepare an Offer, keep them in the talent pool, and when Hired, create the employee record.', 'AI résumé analysis: on a candidate press Analyze CV for a score out of 100, what matches, what is missing, and questions to ask. Choose a job in the filter and press Analyze to score all its résumés, then sort by “Highest AI score first”. It is advice only and never moves anyone.'],
        who: 'Applications view to read; write to change (Admin, HR, Recruiter).',
        tips: ['The AI score shows only when a Super Admin has switched the analyzer on.'],
    },
    '/admin/applications/board': {
        what: 'Candidates by stage on a board.',
        how: ['Move a candidate with the stage selector on their card.', 'Filter by job or source.'],
        who: 'Applications view; write to move.',
    },
    '/admin/applications/reports': {
        what: 'How hiring is going.',
        how: ['Choose the period.', 'Read the summary, how far candidates got, and the breakdown by job and by source.'],
        who: 'Applications view.',
    },
    '/admin/requisitions': {
        what: 'Ask for people; an approved request opens a draft job.',
        how: ['New request: the role, how many people and why.', 'HR or an Admin approves or rejects it. Approval opens a draft job opening.'],
        who: 'Department Manager, HR and Admin request; HR and Admin decide.',
    },

    '/admin/enquiries': {
        what: 'Messages from the contact, service and product forms on the website.',
        how: ['Filter by status or type.', 'Open an enquiry, change its status and add notes.'],
        who: 'Enquiries view to read; write to change (Admin, Recruiter, Sales).',
    },
    '/admin/site': {
        what: 'Text and facts on the public website that you keep up to date here.',
        how: ['Edit a card (Company details, Addresses, Leadership, Founder message, Company figures, HR technology pages and more) and save. Changes show within a minute.', 'Upload the Logo and the Browser tab icon. They update the website header and footer, the admin menu and the sign-in page.'],
        who: 'Website content write (Admin, Marketing).',
    },
    '/admin/resources': {
        what: 'Files published on the public Resources page.',
        how: ['Add a resource: upload the file, give it a title and description, then publish.', 'Unpublish or delete it any time.'],
        who: 'Website content write (Admin, Marketing).',
    },
    '/admin/articles': {
        what: 'Articles for the Resources page.',
        how: ['Write the article and publish it. Only published articles appear on the website.', 'Edit or unpublish later.'],
        who: 'Website content write (Admin, Marketing).',
    },
    '/admin/ads': {
        what: 'A short notice on the homepage.',
        how: ['Write the notice and mark it active. Nothing appears until it is marked active.', 'Switch it off to remove it.'],
        who: 'Website content write (Admin, Marketing).',
    },

    '/admin/users': {
        what: 'Create accounts and choose what each person can do.',
        how: ['Add a user: name, email, role and who they report to. The person gets a welcome email.', 'Change a person’s role, switch them off, or reset their password.', 'Create a custom role with exactly the permissions you choose.', 'Application and enquiry emails go to the roles that handle that work.'],
        who: 'Super Admin only.',
    },
    '/admin/branches': {
        what: 'Each company or office, with its own currency, time zone and weekly off.',
        how: ['Add a branch with its currency, time zone and weekly off.', 'Optionally limit check-in to the office (“Check-in only from the office”).'],
        who: 'Super Admin only.',
    },
    '/admin/email': {
        what: 'Which emails go out by themselves, and what has been sent.',
        how: ['Under Automatic emails switch each kind on or off.', 'Check the Mailbox settings.', 'Reminders show what is scheduled. Sent mail lists what went out and whether it failed.'],
        who: 'Super Admin only.',
    },
    '/admin/audit': {
        what: 'Who changed what, and when. Entries cannot be edited or removed.',
        how: ['Filter by type of record.', 'Read each entry to see who did it and what changed.'],
        who: 'Audit view (Super Admin and Admin by default).',
    },
    '/admin/account': {
        what: 'Your details and sign-in security.',
        how: ['Change your photo and contact details.', 'Change your password under “Change password”.', 'Switch on two-step sign-in with an authenticator app and keep your backup codes.', 'Your employment details are shown here; HR changes them.'],
        who: 'Everyone.',
    },
    '/admin/guide': {
        what: 'This user guide.',
        how: ['“Your access” at the top shows what your sign-in can do.', 'Use the search box to find a feature, or the list on the left to jump to a section.', 'Switch to “Everything” to see pages your role does not have, and who does.', 'Print it or save it as a PDF with the Print button.'],
        who: 'Everyone.',
    },
};

// Pages reached from the sidebar pages above.
export const MORE = [
    { parent: '/admin/crm/leads', title: 'Lead page', what: 'One company: contacts, activity, deals and follow-up.', how: ['Add activity for each call or meeting and choose the next follow-up date.', 'Add more contacts under “More contacts”.', 'Press Create deal when the work is agreed.'] },
    { parent: '/admin/hr/employees', title: 'Employee page', what: 'Everything about one person.', how: ['Edit details, and keep documents (with expiry dates) and bank and ID details.', 'Run the onboarding checklist for new joiners.', 'See leave, attendance and assets, and correct a leave balance.', 'Prepare the offer letter for a new hire.'] },
    { parent: '/admin/pay', title: 'Salaries and rules', what: 'How each person is paid, and the rules of the branch.', how: ['Open a person’s salary: the first line is basic pay; add the other lines.', 'Set the branch rules: deductions and employer contributions, tax slabs (lowest first) and end-of-service rules.', 'Under “Who can see payroll” choose who may view salary.', 'Rates and slabs are entered by you or your CA; the software does not assume them.'] },
    { parent: '/admin/pay', title: 'Loans and advances', what: 'Salary advances and loans, recovered from pay.', how: ['Record a loan with its amount and monthly repayment.', 'The repayment is recovered when each month’s payroll is approved.'] },
    { parent: '/admin/pay', title: 'A payroll run', what: 'One month for one branch.', how: ['Check each person’s lines, add one-off lines, save, and work out again.', 'Approve (by another person), download the bank file and register, then mark as paid.'] },
    { parent: '/admin/fin/documents', title: 'A quote or invoice', what: 'One document with its payments.', how: ['Issue it, record payments, email it, download the PDF, or raise a credit note.', 'Repeat the invoice, add the QR code, and for India fill the e-invoice details.'] },
    { parent: '/admin/applications', title: 'Offer', what: 'The offer prepared on a candidate and the link the candidate opens.', how: ['Prepare the offer on the candidate: designation, branch, salary, joining date and valid-until date, then send it.', 'The candidate gets an email link and can accept or decline without signing in.', 'When accepted, mark them Hired and create the employee record.'] },
];
