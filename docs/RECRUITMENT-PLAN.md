# Recruitment: features 1-13 ka plan

Status: approval ke liye · 16 December 2026

## 1. Abhi kya hai

- Job openings (draft, published, closed, publish aur closing date, zaroori documents)
- Website se application, resume aur certificates ke saath
- Status: New (`pending`), Reviewed, Shortlisted, Interview, Hired, Rejected
- Interview rounds (screening, interview, final) aur unka outcome, notes, export
- Candidate mail: application mili, interview invite, status (aakhri do default mein band)
- Hired application se employee record; employee record se offer letter
- Access: Super Admin, Admin, HR, Recruiter badal sakte hain; Department Manager aur Viewer sirf dekhte hain

## 2. Sab features mein laagu niyam

- **Ek naya stage `Offer`**, Interview aur Hired ke beech. Purani applications waisi hi rahengi.
- **Stage history:** har stage badalne ka time aur user save hoga. Reports isi se banengi, isliye yeh sabse pehle banega. Purane data ki history adhuri rahegi.
- **Source:** har application par `website`, `referral`, `walk-in`, `linkedin`, `naukri`, `agency`, `other`.
- **Candidate ko koi naya automatic mail default mein band** rahega; `/admin/email` se chalu hoga.
- **Salary aur offer** sirf unko dikhega jo application badal sakte hain. Department Manager aur interviewer ko nahi.
- Har badlav audit log mein jayega.

## 3. Features

### 1. Candidate manually add karna
- "Add candidate" form: naam, phone, email, job, source, expected pay, notice period, resume (optional), note.
- Website form ke zaroori fields yahan optional honge. Email ya phone mein se ek zaroori.
- "Candidate ne data rakhne ki ijazat di hai" tick zaroori.
- CSV/Excel import bhi (Naukri ya LinkedIn se nikali list ke liye).
- Same email ya phone pehle se ho to chetavni aur purani application ka link.

### 2. Hiring board
- Columns: New · Reviewed · Shortlisted · Interview · Offer · Hired. Rejected alag filter mein.
- Card par naam, job, experience, source, rating, stage mein kitne din.
- Drag-and-drop, saath mein menu se move (phone aur keyboard ke liye).
- Filter: job, source, recruiter, date.

### 3. Interview panel aur feedback
- Interview schedule karte waqt users mein se interviewer chunna (ek ya zyada).
- Unhe notification aur mail; "My interviews" page par apni list.
- Interviewer ko sirf apne candidate ka resume aur job dikhega, salary aur doosron ka feedback nahi (apna dene ke baad dikhega).
- Feedback: rating 1-5 (skills, communication, culture), recommend haan/nahi, comments.
- Feedback pending ho to agle din reminder.

### 4. Offer stage
- Offer form: designation, branch, salary, joining date, kab tak valid. Wording HR settings ke offer template se.
- Optional approval: banane wala khud approve nahi kar sakta.
- Candidate ko ek private link; wahan offer padh kar **Accept** ya **Decline** (naam likh kar). Time aur IP save.
- Accept par stage Hired aur employee record ek click mein; decline par recruiter ko notification.
- Link expiry ke baad ya offer wapas lene par band.
- Yeh legal e-signature nahi hai; zaroorat ho to signed copy upload hogi.

### 5. Talent pool aur duplicate
- Tags (jaise `react`, `kuwait-visa`), 1-5 rating, "Talent pool mein rakho".
- Skill, tag, experience, city se search.
- Candidate page par usi email/phone ki purani applications.
- Pool wale candidate ko nayi job mein jodna (nayi application banti hai, purani history ke link ke saath).

### 6. Calendar invite
- Interview mail ke saath `.ics` file, sahi timezone (India / Kuwait).
- Meeting link ka field (Teams/Meet ka link paste karna). Time badalne ya cancel par naya mail.
- Link khud banana Google ya Microsoft API maangta hai; woh is plan mein nahi.

### 7. Screening questions
- Har job par apne sawal: text, haan/nahi, ya list; zaroori ya optional.
- Website apply form mein dikhenge; jawab application par.
- "Expected jawab" set karne par mismatch wali application par nishan aur filter. **Automatic reject nahi.**

### 8. Reports
- Funnel (har stage mein kitne, kahan drop), source-wise applications aur hires, time-to-hire, job-wise status, offer acceptance rate.
- Date aur job filter, Excel export.

### 9. Bulk action
- List mein select karke: stage badalna, reject, tag, email (template se).
- Ek baar mein 100 tak; chalane se pehle ginti ke saath confirm.

### 10. Job requisition approval
- Manager request karta hai: title, branch, kitne log, kyun, budget, kab chahiye.
- HR/Admin approve ya reject (wajah ke saath). Approve par **draft job** ban jati hai.
- Job page par kitne vacancy bhare.

### 11. Employee referral
- "My work" mein open jobs; employee naam, contact, resume aur "kaise jaante ho" bhejta hai.
- Referrer ko sirf mota status dikhega (mila, process mein, hired, aage nahi), notes ya salary nahi.
- Source `referral`; report mein referrer. Referral bonus sirf note ke roop mein, payment payroll se manual.

### 12. AI resume matching (external zaroorat)
- Resume ka text nikal kar job description se match: score, matching aur missing skills, chhota summary.
- Sirf **suggestion**; koi automatic reject ya stage change nahi.
- Chahiye: AI API key aur uska kharcha. Resume bahar ki service ko jata hai, isliye apply form ki consent line aur privacy policy badalni hogi. Gender, umar, photo jaisi jankari bhejne se pehle hata di jayegi (jitna mumkin ho).
- Key na ho to feature band rahega.

### 13. Naukri / LinkedIn (external zaroorat)
- Direct integration ke liye unka paid recruiter account aur API/partner access chahiye; bina uske nahi ban sakta.
- Abhi jo ban sakta hai: har job ka source-wise share link (`?source=linkedin`), CSV import (feature 1), aur careers job pages par Google for Jobs schema (agar pehle se nahi hai).

## 4. Data mein badlav

| Cheez | Badlav |
|---|---|
| `Application` | `source`, `stageHistory`, `tags`, `rating`, `inPool`, `answers`, `referredBy`, status `offer`; manual add ke liye resume aur kuch fields optional |
| `Application.interviews` | `panel` (users), `feedback`, `meetingLink` |
| `Job` | `questions`, `requisition` |
| Naye | `Offer`, `Requisition` |

## 5. Banane ka order

| Phase | Features | Kyun is order mein |
|---|---|---|
| A | Stage history, source, 1, 2, 9 | Buniyaad aur rozana ka kaam |
| B | 3, 6 | Interview se jude |
| C | 4 | Offer stage board ke baad |
| D | 5, 7 | Search aur website form |
| E | 8, 10, 11 | Reports ko pichhle data ki zaroorat |
| F | 12, 13 | External account aur faisle ke baad |

Har phase ke baad: backend tests, lint, build, browser check (desktop aur phone). Live par tabhi jayega jab aap push karne ko kahenge.

## 6. Aapke faisle (jawab na mile to yeh maan kar chalunga)

| Sawal | Default |
|---|---|
| Offer bhejne se pehle approval chahiye? | Haan, Admin ya Super Admin |
| Interviewer koi bhi user ho sakta hai? | Haan, sirf apne candidate dikhenge |
| Rejected candidates ka data kab tak rakhna? | Abhi auto-delete nahi; baad mein tay karein (privacy ke liye limit rakhna behtar) |
| Requisition kaun maang sakta hai? | Department Manager, HR, Admin |
| 12: kaunsi AI service? | Jab tak aap key na dein, sirf setting banegi |
| 13: Naukri/LinkedIn account hai? | Nahi maan kar sirf share link aur import |

## 7. Status (16 Dec 2026)

| # | Feature | Status |
|---|---|---|
| 1 | Candidate add aur CSV/Excel import | Ban gaya |
| 2 | Hiring board | Ban gaya |
| 3 | Interview panel aur feedback | Ban gaya |
| 4 | Offer, approval, candidate ka Accept/Decline link | Ban gaya |
| 5 | Talent pool, tags, rating, doosri job mein jodna | Ban gaya |
| 6 | Calendar `.ics` aur meeting link | Ban gaya |
| 7 | Screening questions | Ban gaya |
| 8 | Reports aur Excel export | Ban gaya |
| 9 | Bulk stage, email, tag | Ban gaya |
| 10 | Hiring request (requisition) | Ban gaya |
| 11 | Employee referral | Ban gaya |
| 12 | AI resume matching | **Bana (OpenAI).** Single aur job-wise bulk analyze, score ranking. Chalu karne ke liye `OPENAI_API_KEY` aur consent line ke baad `CV_ANALYZER_CONSENT_OK=true`. Dekho `docs/CV-ANALYZER-PLAN.md` |
| 13 | Naukri/LinkedIn | Share link (`?source=`), CSV import aur JobPosting schema. Seedha API connection paid partner access ke bina nahi ho sakta |

Faisle jo banate waqt liye: Super Admin apna banaya offer aur request khud approve kar sakta hai (warna akele owner wali company atak jaati). Candidate ke mail jo automatic hain (`interview_invite`) default mein band hain; "Send to candidate" button khud dabane par mail jaata hai. Offer ka Accept legal e-signature nahi hai; default offer template mein sign karne wali lines hain, HR settings mein badal sakte hain.

Check hua: backend tests 39/39, lint, build 105/105, Chrome browser check (desktop aur phone width). Check nahi hua: asli mail delivery, asli Teams/Outlook calendar mein `.ics`, Google for Jobs listing.
