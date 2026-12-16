# KAM Global ERP: Plan (CRM + HRM + Finance)

Status: draft for approval · 16 December 2026

## 1. Goal

`kamglobalai.com/admin` par ek hi ERP: **CRM, HRM aur Finance**, ek login, aur har user ko uske role ke hisaab se access. Do offices: **India (Bengaluru)** aur **Kuwait (Hawally)**.

## 2. Abhi kya maujood hai

| Cheez                                                              | Status                               | ERP mein use                      |
| ------------------------------------------------------------------ | ------------------------------------ | --------------------------------- |
| Admin login, users, 8 roles                                        | Live                                 | Single login ki buniyaad          |
| Jobs, applications, resume, interview notes                        | Live                                 | HRM ka Recruitment part ready hai |
| Website enquiries                                                  | Live                                 | CRM mein lead banti hai           |
| Resources, articles, ads                                           | Live                                 | Jaisa hai waisa                   |
| CRM: leads, pipeline, follow-ups, deals, reports, custom CRM roles | Ban gaya, **abhi deploy nahi** | Phase 0 mein live hoga            |
| HR records, attendance, leave, payroll                             | Nahi hai                             | Naya                              |
| Invoices, payments, expenses, accounts                             | Nahi hai                             | Naya                              |

## 3. Sabse bada faisla: kya khud banayein, kya nahi

Payroll ke statutory niyam aur accounting ledger mein galti ka matlab paisa aur penalty hai, aur niyam badalte rehte hain.

**Recommendation:**

- **Khud banayein:** CRM, employee records, attendance, leave, onboarding, assets, quotations, invoices, payments, expenses, approvals, dashboards.
- **Payroll:** salary structure, monthly run aur payslip yahan; statutory calculation ko configurable rakhein aur CA / local consultant se har desh ke liye verify karayein. Return filing CA ke tool se.
- **Books of account:** abhi payroll aur accounting manual hai. Phase 3 mein invoice, payment, expense aur vendor bill ERP mein aayenge, aur CA ko Excel register (sales, purchase, expense, payment, GST) milega. Poora double-entry ledger Phase 5 mein, CA ke saath tay karke.

## 4. Architecture

Ek hi React admin, ek hi Express API, ek hi MongoDB. Alag app ya alag login nahi.

```
Login (User account)
   │
   ├── Permission engine (role → module, action, scope)
   │
   ├── CRM ──► Deal won ──► Finance: Customer, Contract, Invoice
   ├── HRM ──► Payroll approved ──► Finance: Salary payable
   └── Finance
          │
   Shared: Company/Branch · Approvals · Audit log · Notifications · Files · Numbering · Currency
```

**Code structure:** `backend/src/modules/{core,crm,hrm,finance}` aur `frontend/src/admin/{crm,hrm,finance}`.

**User aur Employee alag records:**

- *User* = login account.
- *Employee* = HR record. Har employee ko login mil sakta hai; har user employee ho, zaroori nahi (jaise external auditor).

**Core (sabse pehle banega):**

| Part              | Kaam                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| Company / Branch  | India aur Kuwait alag legal entity, currency, timezone, weekend, holidays, invoice number series |
| Permission engine | Section 5                                                                                        |
| Approval workflow | Leave, expense, invoice, payroll: kaun approve karega, kitni amount tak                          |
| Audit log         | Kisne kab kya badla (purani aur nayi value)                                                      |
| Notifications     | Admin mein aur email se                                                                          |
| Private files     | Documents sirf permission ke saath download                                                      |
| Money             | Amount integer minor units mein. **KWD mein 3 decimal** hote hain, INR mein 2              |
| Exchange rates    | Date ke saath rate; har transaction apni currency aur base currency dono mein                    |

Note: maujooda CRM amounts ko 2 decimal tak round karta hai aur currency list mein KWD nahi hai. Ye Phase 1 mein theek karna hoga.

## 5. Single login aur role-wise permission

Permission teen cheezon se banegi:

- **Module / screen:** jaise `hrm.leave`, `finance.invoice`, `crm.lead`y
- **Action:** view, create, edit, delete, approve, export
- **Scope:** *own* (sirf apna), *team* (apne reportees), *branch* (India ya Kuwait), *all*

Iske upar **sensitive fields** (salary, bank account, PAN, Civil ID, passport) ki alag permission.

### Default roles

| Role                     | CRM        | HRM                                           | Finance                               |
| ------------------------ | ---------- | --------------------------------------------- | ------------------------------------- |
| Super Admin              | Sab        | Sab                                           | Sab                                   |
| Management / Director    | View all   | View all                                      | View all, bade approvals              |
| HR Manager               | Nahi       | Sab (branch), payroll prepare                 | Sirf payroll summary                  |
| HR Executive / Recruiter | Nahi       | Records, attendance, recruitment; salary nahi | Nahi                                  |
| Finance Manager          | Deals view | Payroll approve                               | Sab                                   |
| Accountant               | Nahi       | Payroll view                                  | Create, edit; apni entry approve nahi |
| Sales Manager            | Team       | Self + team leave approve                     | Apne customers ke invoice view        |
| Sales Executive          | Own leads  | Self service                                  | Nahi                                  |
| Department Manager       | Nahi       | Self + team                                   | Team expense approve                  |
| Employee                 | Nahi       | Self service                                  | Apna expense claim aur payslip        |
| Auditor (read-only)      | View       | Nahi                                          | View + export                         |

Super Admin naye role bana sakega aur ye table screen se badal sakega.

### Zaroori niyam

- Koi apna khud ka leave, expense, payroll ya invoice approve nahi kar sakta.
- Permission server par check hogi; button chhupana sirf suvidha hai.
- Role mein permission na ho to access nahi; koi default access nahi.
- Super Admin, HR aur Finance ke liye **two-factor login (2FA)**.
- Maujooda users aur roles migrate honge, kisi ko dobara account banane ki zaroorat nahi.

## 6. Features

Priority: **A** = pehle release mein, **B** = baad mein.

### 6.1 CRM

| Feature                                                                     | Priority |
| --------------------------------------------------------------------------- | -------- |
| Leads, import/export, pipeline, follow-ups, deals, reports, enquiry se lead | Ban gaya |
| Accounts aur multiple contacts per company                                  | A        |
| Quotation / proposal banana, PDF, email, versions                           | A        |
| Scope "own / team": sales wala sirf apni leads dekhe                        | A        |
| Follow-up reminder email                                                    | A        |
| Contract record, renewal reminder                                           | A        |
| Sales targets aur achievement                                               | B        |
| Email / WhatsApp history                                                    | B        |

### 6.2 HRM

| Area             | Features                                                                                                   | Priority        |
| ---------------- | ---------------------------------------------------------------------------------------------------------- | --------------- |
| Employee master  | Personal, job, department, manager, documents, emergency contact, bank                                     | A               |
| Organisation     | Departments, designations, org chart                                                                       | A               |
| Onboarding       | "Hired" application se employee record; checklist, offer letter                                            | A               |
| Leave            | Leave types, balance, apply/approve, holiday calendar per branch, carry forward                            | A               |
| Attendance       | Web check-in/out, late, regularisation, monthly register; biometric import                                 | A (biometric B) |
| Self service     | Profile, leave, attendance, payslip, documents, expense claim                                              | A               |
| Document expiry  | Visa, Civil ID, passport, contract: pehle se alert                                                         | A               |
| Payroll          | Salary structure, earnings/deductions, loss of pay, monthly run, approve, lock, payslip PDF, bank file     | A               |
| India statutory  | PF, ESI, Professional Tax, TDS, gratuity (CA verify karega)                                                | A               |
| Kuwait statutory | End-of-service indemnity, leave salary, PIFSS (Kuwaiti staff), bank salary file (consultant verify karega) | A               |
| Exit             | Resignation, notice, clearance, full and final settlement                                                  | B               |
| Assets           | Laptop, SIM, access card: issue aur return                                                                 | B               |
| Performance      | Goals, review cycle, ratings                                                                               | B               |
| Timesheets       | Project-wise hours, client billing ke liye                                                                 | B               |
| Training         | Course, attendance, certificates                                                                           | B               |

### 6.3 Finance

| Area            | Features                                                                                                | Priority              |
| --------------- | ------------------------------------------------------------------------------------------------------- | --------------------- |
| Masters         | Customers (CRM se), vendors, services, tax rates, bank accounts                                         | A                     |
| Invoicing       | Quotation → invoice, recurring invoice, credit note, PDF, email                                        | A                     |
| India GST       | GSTIN, HSN/SAC, CGST/SGST/IGST, export under LUT; e-invoice agar turnover par lagu ho (CA confirm kare) | A                     |
| Receivables     | Payment receipt, partial payment, outstanding, ageing, reminder                                         | A                     |
| Expenses        | Employee claim, receipt upload, approval, reimbursement                                                 | A                     |
| Payables        | Vendor bill, due date, payment                                                                          | A                     |
| Payroll posting | Approved payroll se salary payable                                                                      | A                     |
| Bank            | Statement import aur reconciliation                                                                     | B                     |
| Budgets         | Department budget vs actual                                                                             | B                     |
| Accounting      | Chart of accounts, journal, ledger, trial balance, P&L, balance sheet                                   | B (section 3 dekhein) |
| Export          | CA ke liye Excel registers (Tally format bad mein, agar CA chahe)                                       | A                     |

**Finance ke niyam:** issued invoice edit ya delete nahi hoga, sirf credit note ya cancel. Number series bina gap ke. Month close ke baad entry band.

### 6.4 Module ke beech ke flow

1. Website enquiry → Lead → Deal won → Customer + Contract → Invoice → Payment
2. Job application → Hired → Employee → Login → Onboarding
3. Attendance + Leave → Payroll → Payslip → Salary payable
4. Expense claim → Manager approve → Finance pay
5. Timesheet → Client invoice (B)

### 6.5 Dashboards

- **Management:** pipeline, revenue, receivables, payroll cost, headcount; India, Kuwait ya dono.
- **HR:** aaj present/absent, pending leave, expiring documents, open positions.
- **Finance:** aaj ka due, overdue invoices, cash in/out, pending approvals.
- **Employee:** mera attendance, leave balance, payslip, tasks.

### Sales ki visibility (tay ho gaya)

Sales Executive sirf apni leads aur deals dekhega. Sales Manager apni team ki, Management aur Super Admin sabki. Iske liye har user par "reports to" field Phase 1 mein judega, aur HRM mein wahi employee ka manager banega.

## 7. Phases

Har phase apne aap mein live ho sakta hai. Agla phase tabhi jab pichhle ko aapki team use karke OK kare.

| Phase                      | Kya banega                                                                                   | Size         | Kab "done"                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------- |
| **0. Tayari**        | Staging site, automatic database backup aur restore test, CRM deploy                         | Chhota       | Staging par CRM chale; backup se restore ho jaye                                       |
| **1. Core**          | Branch, permission engine, approvals, audit log, 2FA, money/KWD, menu modules mein           | Medium       | Har purana user waise hi kaam kare; permission tests pass                              |
| **2. HRM basic**     | Employee master, org chart, documents, leave, holidays, attendance, self service, onboarding | Bada         | Ek mahina poori team leave aur attendance isme daale                                   |
| **3. Finance basic** | Customers, quotation, invoice, GST, payments, expenses, vendor bills, export                 | Bada         | Ek mahine ke invoices CA ke hisaab se mil jayein                                       |
| **4. Payroll**       | India aur Kuwait payroll, payslip, bank file, posting                                        | Bada         | **2 mahine purane tareeke ke saath parallel run**, ek rupaye / fils ka farq nahi |
| **5. Advanced**      | Performance, assets, timesheets, budgets, bank reconciliation, accounting (agar chahiye)     | Medium–bada | Feature-wise                                                                           |

Payroll ko Finance ke baad isliye rakha hai ki use leave aur attendance ka saaf data chahiye.

## 8. Security aur data

- **Staging zaroori hai.** Abhi `main` par push karte hi live deploy ho jata hai. Salary aur invoice wale system mein pehle staging par test hona chahiye.
- **Backup:** roz automatic, alag jagah par, aur mahine mein ek baar restore test.
- **Sensitive data** (bank, PAN, Civil ID, passport): encrypted, screen par masked, har dekhne ki audit entry.
- Documents public folder mein nahi.
- Login rate limit, 2FA, session expiry.
- Employee data privacy: India ka DPDP Act aur Kuwait ke niyam; consultant se confirm karein.
- **Server:** ERP ke saath PM2 ki 400 MB memory limit aur shared VPS ko dobara dekhna hoga (PDF, payroll run, reports). Bhaari kaam background job mein.

## 9. Faisle

**Tay ho chuke (16 December 2026):**

| Sawal                                        | Faisla            |
| -------------------------------------------- | ----------------- |
| Kuwait alag company, alag books aur invoice? | Haan              |
| Payroll aur accounting abhi kaise?           | Manual            |
| Sales wale ek dusre ki leads dekhenge?       | Nahi              |
| Pehle kya?                                   | HRM, phir Finance |

**Abhi baaki:**

| # | Sawal                                                           | Jab tak jawab na ho, maanenge |
| - | --------------------------------------------------------------- | ----------------------------- |
| 1 | India aur Kuwait mein kitne employees?                          | 100 se kam total              |
| 2 | Invoice kin currencies mein?                                    | INR, KWD, USD                 |
| 3 | Attendance web se ya biometric machine se?                      | Web check-in                  |
| 4 | Ek mahine ki manual salary sheet (naam hata kar) mil sakti hai? | Phase 4 se pehle chahiye      |
| 5 | Har desh mein leave types aur saal ki chhuttiyan kitni?         | Screen se set honge           |

## 10. Gap review (16 December 2026): ye sab plan mein jud gaye

Poora ERP dobara dekhne par ye cheezein missing mili. Sab plan ka hissa hain.

### Batch 1: Live se pehle zaroori

| # | Feature | Kaise |
| - | --- | --- |
| 1 | Exit ke baad login band | Last working day nikalte hi linked login apne aap disable |
| 2 | Forgot password | Email par ek baar chalne wala link, 30 minute tak |
| 3 | Automatic backup | `scripts/backup.sh`: database aur uploads, roz; VPS par cron se (server par lagana baaki) |
| 4 | Staging site | Alag folder, database aur port; steps `docs/GO-LIVE.md` mein (server par banana baaki) |

### Batch 2: Business ke liye important

| # | Feature | Kaise |
| - | --- | --- |
| 5 | Advance payment | Customer se ya vendor ko advance, baad mein invoice / bill par adjust |
| 6 | Vendor payment par TDS | Bill payment mein TDS alag, books mein TDS payable |
| 7 | Salary income tax TDS | Saalana slab har branch mein set; rates CA bharega (khaali = tax nahi katega) |
| 8 | Salary revision history | Har badlav kis mahine se lagu; purane mahine ka payroll purane structure se |
| 9 | Employee loan / advance | Kist har payroll se katti hai, baaki balance dikhta hai |
| 10 | Bulk import | Employees, customers / vendors aur purane outstanding invoices Excel / CSV se |
| 11 | Check-in par rok | Branch ke office IP aur / ya location ke andar hi (dono optional) |
| 12 | Invoice mail mein PDF | Server par PDF bankar attach |

### Batch 3: Sahulat

| # | Feature | Kaise |
| - | --- | --- |
| 13 | Global search | Permission ke hisaab se leads, employees, customers, documents, applications |
| 14 | Announcements | Notice board, poori company ya ek branch, dashboard par |
| 15 | Probation reminder | Confirmation ki date se pehle HR ko yaad dilana |

### Baad mein (bahar ke account chahiye)

Aane wale email (mailbox access) aur WhatsApp history (WhatsApp Business API).
