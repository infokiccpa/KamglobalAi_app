# CA review sheet: GST, TDS, payroll

Prepared by Claude as a checklist for a practising Chartered Accountant. Claude is not a CA and cannot sign anything off.
Figures marked **(verify)** come from general knowledge that may be out of date. Indian tax law changed in 2025-26
(Income-tax Act 2025 takes effect from 1 April 2026, with new section numbers), so every rate and section below must be
checked against the current notification before it is typed into Settings. The app ships with **no** statutory rates filled in.

Where the app stands today:

| Area | What the app does | What it does not do |
|---|---|---|
| GST invoice | Seller and buyer GSTIN, state, HSN/SAC per line, CGST+SGST or IGST by state, export under LUT note, credit notes | No composition scheme, no reverse charge, no cess, no place-of-supply rules beyond state vs state |
| GST summary | Output tax by B2B, B2C, exports, rate, HSN; input tax from vendor bills; net payable | Not the GSTR-1 / GSTR-3B upload file, no credit-note / amendment tables, no ITC eligibility rules (blocked credits, 180-day rule, GSTR-2B match) |
| E-invoice | Prepares the portal's data; stores IRN and QR you paste back | No direct portal link (needs a GSP account) |
| TDS (non-payroll) | Records customer deductions and vendor deductions with a free-text section, deposits, books posting | No rate table, no threshold checks, no challan format, no Form 26Q / 24Q / 26AS reconciliation file |
| Payroll | Salary structure, unpaid leave, overtime, loans, PF/ESI-style rules with percent and ceiling, income-tax slabs, payslip, bank file, statutory statements (working summaries) | No rates filled in; no PF ECR, ESI return, Form 16, PT slabs; Kuwait PIFSS not built |

## 1. GST (India)

Questions for the CA, with what Claude believes (verify each):

1. **Rates.** The Rates page takes any rate. Standard slabs have been 5, 18 and 40 percent with 0 for exempt after the September 2025
   rationalisation; 12 and 28 percent were removed for most goods. Services offered by KAM (software, consulting, marketing): confirm
   SAC codes and rate for each service in Settings → services. **(verify)**
2. **HSN/SAC digits on invoices.** Required digits depend on annual turnover (4 vs 6). Confirm which applies and whether the app should
   enforce it.
3. **Place of supply.** The app picks CGST+SGST when the customer's state equals the company state, IGST otherwise, and "export under
   LUT" when the customer's country is not India. Confirm this is enough for services (where place of supply can differ).
4. **Export of services.** Zero-rated with LUT, payment in convertible foreign exchange. Confirm the wording of the note and that the
   LUT number is stored in Settings → "Note on export invoices".
5. **E-invoice threshold.** Mandatory above an aggregate turnover limit (₹5 crore in recent years) **(verify)**. Confirm whether KAM is
   covered, and the 30-day reporting window rule.
6. **Return filing.** GSTR-1 monthly or quarterly (QRMP), GSTR-3B. The summary page gives totals only. Decide whether a portal-ready
   JSON is needed or the CA keys the totals in.
7. **Input credit.** The summary adds all input tax from vendor bills. Blocked credits, vendors without GSTIN and mismatches with
   GSTR-2B are not handled.
8. **Credit notes.** Credit notes reduce output tax in the month they are issued. Confirm the rule on time limits for issuing them.

## 2. TDS

1. **Receivable side (customers deduct from KAM).** Common sections are 194J (professional / technical services, 10 percent, 2 percent
   for technical services) and 194C (contractors, 1 or 2 percent). **(verify, and note that section numbers change under the new Act.)**
   The app records the deducted amount and a section label you type, to match Form 26AS / AIS.
2. **Payable side (KAM deducts from vendors).** The app records what was deducted but does **not** check thresholds or compute the
   amount. Confirm the sections KAM must apply, thresholds, the higher rate without PAN, and who calculates (the app only records).
3. **Deposit due dates.** Normally the 7th of the next month (30 April for March) **(verify)**. The app takes a challan number and BSR
   code but does not warn about due dates or interest.
4. **Returns.** Quarterly Form 26Q (non-salary) and 24Q (salary) are not generated. Confirm whether the CA files these from the
   exported registers.
5. **TDS on salary (section 192).** See payroll below.

## 3. Payroll (India)

The payroll settings page needs the CA to enter:

1. **PF.** Employee and employer 12 percent of basic, on a wage ceiling of ₹15,000 monthly **(verify)**; split of employer share
   (EPS 8.33 percent, EPF 3.67 percent) and admin charges. The app's rule table has percent and ceiling per rule, so these can be set
   up as rules; the EPS split and admin charge are not modelled.
2. **ESI.** Employee 0.75 percent, employer 3.25 percent, applicable up to ₹21,000 monthly wages **(verify)**. Applies per branch.
3. **Professional tax.** State-specific slabs (Karnataka for Bengaluru). The app has no PT slab table; it can be modelled as a
   rule only if the CA gives a flat amount.
4. **Income tax on salary.** The app accepts slabs, standard deduction, rebate limit and cess. Old vs new regime choice per employee
   is not modelled; one regime is set per branch. For the new regime in FY 2025-26 the slabs ran 0–4 lakh nil, then 5, 10, 15, 20,
   25 and 30 percent in 4-lakh steps with a 12-lakh rebate limit and ₹75,000 standard deduction **(verify, and confirm FY 2026-27 under
   the new Act)**.
5. **Gratuity.** Settings default to 15 days per year of service on basic, 26-day month, 5 years minimum. Confirm against the
   Payment of Gratuity Act and the company policy; the cap and the "last drawn basic plus DA" definition are not applied.
6. **Statutory statements.** The app produces working summaries (PF, ESI, PT, TDS) as spreadsheets. The ECR text file, ESI return
   format, Form 16 and Form 24Q are **not** produced.
7. **Leave encashment and bonus.** Payment of Bonus Act, notice pay and leave encashment on exit are entered as free lines in the
   exit settlement; the app computes only gratuity and unused paid leave as starting figures.

## 4. Kuwait (Hawally branch)

Not reviewed. Kuwait has no personal income tax for residents; Kuwaiti nationals are covered by PIFSS (social security) with
employer and employee shares set by law, and end-of-service indemnity for expatriates follows the Private Sector Labour Law.
The app has no PIFSS rule set or indemnity formula beyond the generic gratuity settings. A Kuwaiti accountant should confirm.
Also confirm whether Kuwait invoices need VAT (none at present) and the currency display (3 decimals for KWD, which the app uses).

## 5. Books and year end

1. Chart of accounts is fixed (about 40 accounts) and the profit carries forward on its own. Confirm it matches the CA's schedule III
   layout for the balance sheet.
2. Depreciation: straight line or written-down value per asset, monthly from the purchase month. The Income-tax Act block-of-assets
   depreciation and the Companies Act schedule II rates are **not** applied; the CA gives life and rate per asset.
3. Exchange gain or loss is off by default per branch. Confirm the treatment (realised vs unrealised, revaluation at year end).
4. Final settlement entry on exit: positive lines are salary cost; recoveries other than loans reduce that cost. Confirm.

## 6. What to send the CA

- This sheet, plus screenshots of Settings, one issued invoice (PDF), the GST summary, the TDS tab, one payslip and the statutory statement.
- Ask for: a filled settings sheet (rates, rules, slabs), approved invoice layout, and a yes/no on each item marked above.
