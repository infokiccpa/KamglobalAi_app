# Accounting additions: plan

Built after reading the finance code (invoices, bills, claims, payments, bank, budgets, journals, books worked out from records). Order is by daily usefulness. Each phase ends with backend tests, lint, build and a browser check on desktop and phone. Nothing is pushed until asked.

Rules that hold for every phase:
- Amounts stay in the smallest currency unit; reports show them in the branch currency or the document currency.
- No tax rate, section, slab or return format is invented. Anything legal is a working summary for your CA, labelled so.
- Existing books must not change by accident: a new posting into the books is switched on only where it cannot double count.

| # | Phase | What | Where |
|---|-------|------|-------|
| F1 | Statements and ageing | Customer or vendor statement for a period with running balance (per currency); who owes what by age: not due, 1-30, 31-60, 61-90, over 90 days | Finance reports |
| F2 | GST working summary | Output tax by type and rate, B2B list, B2C, exports, credit notes, HSN summary, input tax and net; CSV. Not the portal JSON | Finance reports |
| F3 | TDS | Deducted by customers (to match with 26AS) and deducted from vendors (payable); record of deposits (challans); what is still to deposit. Deposits post to the books | Finance reports |
| F4 | Fixed assets | Register, monthly depreciation (straight line or written-down), book value, disposal; depreciation posts to the books | Fixed assets |
| F5 | Vendor control | Approval above a limit before payment; debit notes against a bill | Vendor bills |
| F6 | Year-end | Lock the books to the year end after checks (drafts, missing exchange rates); profit carried forward is already automatic | Finance settings |
| F7 | Exchange gain and loss | Realised gain or loss when a foreign payment is received at a different rate than the invoice. Off by default per branch | Finance settings |
| F8 | Projects | A project name on invoices and bills; income, cost and profit per project | Finance reports |
| F9 | Bank rules | Text on a bank line sets its note automatically on import (bank charges, interest) | Bank |

Not built, and why:
- Purchase orders and three-way match: needs how you buy; ask before building.
- Petty cash: use a journal or an expense claim until the volume justifies it.
- Online payment link (Razorpay, KNET), GST portal filing, e-way bill: need accounts and API access.
- PIFSS or other Kuwait filings: need formats from the authority or your consultant.
