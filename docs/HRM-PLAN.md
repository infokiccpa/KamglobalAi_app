# HRM additions: plan and status

All items below are built and tested locally. Nothing here is pushed or live until it is committed and pushed to `main`.

Rates, slabs and legal wording are never filled in by the software: they are entered or confirmed by your CA, consultant or lawyer.

## 1. Shifts, roster, late rules (HR → Shifts & roster)
- Shifts per branch with start, end, "on time up to N minutes", and "half day if later than N minutes".
- A usual shift per employee, and roster entries (a different shift or a day off) for single days or ranges.
- The roster replaces the branch weekend for that person on that day: a day off shows as weekly off, and a shift on a weekend is a working day. It is used by the attendance register and by "cut pay for absence" in payroll.
- Late and half-day marks are worked out from the shift on check-in, correction, HR entry and biometric import. Pay is cut for a half-day mark only when the branch has "cut pay for absence" switched on.

## 2. Overtime and comp-off
- Employees file overtime (day, hours, pay or comp-off); a manager approves or rejects; nobody decides their own.
- Comp-off needs at least 4 hours; 8 hours = 1 day, in half-day steps. Approval adds the days to the "Comp off" leave type.
- Paid overtime goes into payroll as an "Overtime" earning when the branch sets a multiplier (Payroll → Rules). Hourly rate = basic ÷ days in month ÷ hours per day. Multiplier 0 = nothing is paid.

## 3. Letters and certificates
- Employee asks; HR prepares the wording (starting wording for salary certificate, employment verification, experience, relieving, address proof), fills any blank, and issues; the employee opens and prints it.
- Salary appears only for HR who may see pay. The starting wording must be checked by your HR or legal adviser.

## 4. Policies, warnings, celebrations
- Policies with versions; employees acknowledge; HR sees who has not. Changing the wording can ask everyone again.
- Warnings and records: only HR with sensitive access and the employee concerned see them; the employee can reply.
- Birthdays and work anniversaries for the next 30 days (names and days only) on My HR.

## 5. HR helpdesk, probation, renewals
- Helpdesk cases with a thread; complaints are confidential by default (only HR with sensitive access).
- Probation list with confirm or extend; the reminder stops once confirmed.
- Renewals: passports, IDs, visas and contracts expiring within 180 days with "started" and "submitted" progress.

## 6. Statutory statements and tax declaration (needs your CA)
- Statutory statements (Payroll → Statutory statements): for any payroll rule, per person for a period from approved runs: employee share, employer share, totals, CSV. Identity numbers (PAN or Civil ID) only for people with sensitive access. This is a working statement, not the PF ECR, ESI or other portal upload format.
- Yearly pay and tax statement per person (data for the CA's Form 16; not Form 16 itself). The employee can read their own via the API.
- Tax declaration (India): items with proof, sent to HR, verified. When "take verified declarations off yearly pay" is on for the branch, TDS uses them. Turn it on only when the slabs match the regime your CA uses.
- Not built: Kuwait PIFSS file, PF ECR, ESI return, Form 24Q / Form 16 generation.

## 7. Growth
- Skills matrix: self rating and manager rating, 0 to 5.
- 360° feedback: HR starts a round and chooses raters; answers are stored without the rater; a group is shown only when at least two people in it answered (manager and self are one person each); the person sees results after HR closes the round.
- Manpower plan: planned against actual headcount by branch and department, with open hiring.

## Not built on purpose
- Automatic late-based pay cuts beyond the half-day mark, and any statutory rates: they depend on your policy and law.
