# Hospital management system: discovery and implementation plan

Build a new desktop-first hospital management system (HMS) with equivalent administrative workflows and an original interface. The reference admin is for observation only. Do not copy its branding, assets, HTML, code, wording, or production data.

## How the reference was reviewed

Two read-only passes of the shared admin session on 29 December 2026, at a 1440 × 900 desktop viewport. Each page's field labels, input types, dropdown option *types* (not names), buttons and table headings were recorded. No forms were submitted, no patient record was opened, nothing was exported, printed, created, updated or deleted, and Logout was not invoked. The reference is a live hospital system holding patient data, so "add, then revert" testing was **not** done: a revert would still leave receipts, audit rows and numbering gaps. Run write tests against this project's synthetic seed instead.

Result: 24 of 28 menu destinations loaded; Logout was identified but not invoked. `ViewAdvanceSlip.aspx` timed out (45 s) on both passes. `DailyIncomeSummary.aspx`, `DoctorWisePaymentReport.aspx` and `PatientWiseDoctorPaymentReport.aspx` returned HTTP 500 — server-side errors, not access blocks. Their behavior is inferred from the dashboard and related reports and is marked *proposed*.

## Menu and field inventory

### Dashboard (observed)

Six counters: Total Out Patient, Total In Patient, Patient Discharged, Advance Received, Advance Adjusted, Final Bill Charges. Three charts: OP department-wise summary, daily income (advance received, advance adjusted, head-wise, gross, discount, net) and OP doctor-wise consultation summary. Counter "View Details" links are dead (`#`).

### Manage Master (observed)

| Screen | Fields | List columns / actions |
| --- | --- | --- |
| Department | Name | Remove |
| Doctor | Name, Department, Mobile, PAN, Specialization | Name, Mobile, PAN, Specialization; Remove |
| Room information | Three linked forms: Room type (name); Room category (room type, name); Room (type, category, number, charge per day) | Each list has View/Remove. Types seen: Rooms, General Ward, Critical Care. |
| Test | Department, Test name, Amount, Unit, Normal value | Search by test or department; Edit |
| User | Name, Username, Password, Gender, User type | Search; View/Remove. **The list shows passwords** — do not replicate. User types: Admin, Accountant, Receptionist, Pathology. |
| Drug | Name, Route, Dosage, Frequency, Duration, Instruction | Edit |

Gender options: Male, Female, Transgender.

### Manage Patient (observed)

- **OP registration:** Patient name, Age, Gender, Mobile, Registration date and time, Doctor, Address. Saves and proceeds to billing. List: Status, UHID, OP No, Name, Age, Gender, Mobile, Date, Doctor; search by name, UHID or mobile.
- **IP registration:** The OP fields plus Relation type (Father/Mother/Son/Daughter/Husband/Wife/Guardian of), Guardian name, Referred by (default SELF), Room type → Category → Room number (cascading), Patient type (Emergency, OPD Admission, GJAY government scheme). List adds IP No and Remove.
- The OP-to-IP report matches by UHID, so a patient identity (UHID) is shared between OP visits and IP admissions.

### Advance Payment

- **Receive IP Advance (observed):** Search admitted patients, then a "Receive Advance" action per row. The amount form is rendered server-side after the click and was not opened. *Proposed:* amount, payment mode, date, remarks.
- **View Advance Slip (blocked: timeout).** *Proposed:* search receipts and reprint.

### Manage Bill (observed)

- **Outdoor department bill:** Pick patient; Payment type (Cash, Card, UPI), Payment date, then repeated lines of Department → Test (amount auto-filled), Discount, After discount. Actions: Add Test, Add bill, View/Print.
- **Receive doctor consultation:** Pick an OP visit; Payment type, Payment date, Head, Doctor, Amount, Discount, After discount. Actions: Save, View/Print.
- **Search / View OP bill:** Search by patient; columns Test date, MR number, Name, Department, Amount, Discount, After discount; actions View/Return, Print. Return/refund rules are **unknown**.

### Manage Discharge (observed)

- **Patient final bill:** Pick an admitted patient. 19 charge heads: Bed, Registration, Nursing, Nursery, Diet, Oxygen inhalation, BT cross matching, OT/LR/surgical appliances, Dressing, Biopsy, Laboratory investigation, X-ray and ECG, Ultrasound, Endoscopy, CT scan, Dialysis, Medicine and drug, Ambulance, Miscellaneous. Plus Discount, Discharge date, Total days stay, Payment mode (Cash, Card, UPI), Payment date, and one or more doctor-charge rows (doctor, amount). Actions: Show total, Add doctor details.
- **View / modify final bill:** Columns Bill number, Name, Age/Gender, Admission date, Discharge date, Total, Refund, Discount, Advance, Payable; actions Print, View (edit).

Payable = Total − Discount − Advance; a negative payable is a refund. *Proposed — confirm with accounts.*

### All Reports

| Report | Filters | Columns | Status |
| --- | --- | --- | --- |
| OP department-wise | Staff, date range, department, payment type | Date, Patient, Reg. date, Department, Payment type, Amount; totals by Cash/Card/UPI and net | Observed |
| Daily income summary | Date range | Same measures as the DCR | HTTP 500; proposed |
| Day-wise collection (DCR) | Date range | Date, Advance received, Advance adjusted, Head-wise total, Gross, Discount, Net; Export | Observed |
| Patient-wise room chart | Patient search | UHID, Name, Age/Sex, Admission date, Doctor, Address, Room; Export | Observed |
| IP admission-wise | Date range, patient | UHID, IP No, Name, Age/Gender, Mobile, Date, Doctor, Room, Referred by; Export | Observed |
| OPD → IPD conversion | OPD date range, department, search | OP and IP numbers, dates, departments, doctors, days between, admissions count | Observed |
| IP discharge-wise | Date range, patient | Bill No, Name, Discharge date, Payment date, Total, Refund, Discount, Advance, Payable, Mode; Export | Observed |
| Doctor-wise payment | Date range, doctor | Consultation and final-bill doctor charges per doctor | HTTP 500; proposed |
| Patient-wise advance | Date range, patient, payment type | MR No, Name, Reg. date, Amount, Payment date, Mode, Room; totals by mode | Observed |
| Patient-wise doctor payment | Date range, patient | Doctor payments per patient | HTTP 500; proposed |

Payment-type filters on reports include Credit and Fund Transfer, which the entry forms don't offer. *Unknown:* whether these are legacy values.

### Account (observed)

Change password (new, confirm — no current-password check; this project requires the current password). Logout.

## Stack

Taken from the [technology stack guide](../../vani-samputa-temp/docs/technology-stack-and-component-guide.md):

- Node.js 22, npm, Next.js App Router, React, TypeScript, Tailwind CSS 4.
- Local React components, Lucide icons, Sonner toasts, `next/font`. No component kit.
- MySQL with Prisma 7 and `@prisma/adapter-mariadb`. Money is stored as `DECIMAL(12,2)` and calculated in integer paise.
- Auth.js (`next-auth` v5) credentials sign-in, bcrypt hashes, JWT sessions, no public registration. Roles are checked on the server in every page and server action.
- ESLint, `node:test` with `tsx`. Reports export CSV; add XLSX only if the hospital requires it.
- Not used: media, PWA/offline, push, Google sign-in.

## Phases

| Phase | Delivery | Acceptance gate | Status |
| --- | --- | --- | --- |
| 0. Discovery | This inventory | Owner confirms open questions below | Done (read-only) |
| 1. Foundation | Scaffold, schema and migrations, synthetic seed, sign-in, role guard, desktop sidebar shell, change password, logout, audit log | Lint, tests and build pass; private routes redirect to sign-in; role checks run on the server | Built and verified |
| 2. Master data | Departments, doctors, room types/categories/rooms, tests, users, drugs; deactivate instead of delete once used | Admin-only writes; inactive entries hidden from new transactions; history still readable | Built and verified |
| 3. Patient registration | UHID patient identity, OP visits, IP admissions with cascading bed picker; returning-patient lookup | A returning patient reuses the UHID; an occupied bed can't be assigned twice | Built and verified |
| 4. Advances and OP billing | IP advance receipts and slip reprint, outdoor department bill with multiple tests, doctor consultation, OP bill search | Totals in paise; receipts print; each payment is one transaction with an audit row | Built and verified |
| 5. Discharge | Final bill with 19 heads plus doctor charges, advance reconciliation, refund, bed release; bill list and correction | An admission can be finalized only once; advance is applied once; bed freed | Built and verified |
| 6. Reports and dashboard | 10 reports with filters, totals, CSV export and print; dashboard counters and charts from the same queries | Report totals match seeded transactions | Built and verified |
| 7. Release readiness | Staging walkthrough with staff, accessibility pass, backups, monitoring, data migration plan | Hospital sign-off | Not started |

### Verification (local, synthetic data)

Every menu was clicked through at 1440×900 on the local dev build with the demo seed, signed in as an administrator and as a receptionist. All pages returned 200 with no server errors. The write flows were exercised end to end: OP registration (including a validation error that keeps typed values), department bill, consultation receipt, bill return, IP admission with the bed picker, advance receipt, final bill and discharge, admin bill correction, user creation and deactivation, the 10 reports and CSV export. The receptionist was redirected away from reports, masters and discharge, the CSV export returned 403, and finance totals were hidden from the dashboard. In print view, the sidebar, top bar and action forms are hidden. No test writes were made on the reference site.

### Decisions taken in the build (confirm with the hospital)

- OP bill prices always come from the test master; staff enter only discounts.
- OP bill return is whole-bill only, administrator-only, needs a reason, and can happen once.
- A final bill can be corrected by administrators only, with a reason; the before and after values are written to the audit log.
- An admission entered by mistake can be removed by an administrator only while it has no advance or final bill; the bed is released.
- Bed charge is prefilled as billable days × room rate and stays editable.
- Doctor payment reports count consultation fees plus final-bill doctor fees (proposed).
- Credit and Fund Transfer payment modes are not offered yet (open question 5).

## Open questions for the hospital

1. OP bill **return**: full or per-line, refund mode, who may approve.
2. Final bill **modify**: allowed after payment? Currently admins only, with audit.
3. Bed charge: auto-calculate days × room rate, or enter manually? (Currently prefilled, editable.)
4. Room transfer during a stay, and how it's billed.
5. Credit / Fund Transfer payment types: still in use?
6. Numbering formats for UHID, OP No, IP No, receipts and bills, and whether they reset yearly.
7. Doctor payment reports: which amounts count (consultation only, or also final-bill doctor charges)?

## Reusable Copilot discovery prompt

> Review the hospital admin workflow from the desktop view (1440 × 900). Start with the visible navigation and inventory every menu and submenu, including dashboard actions and account controls. Use the already-authorized session. In production, inspect screen structure only: record field labels, input types, dropdown option types, buttons and table headings. Do not open patient records, search for people, submit forms, download or print reports, change settings, log out, or create/update/delete anything — even if it could be reverted. Do not include production data, credentials, or personal identifiers in outputs. If a page times out or returns an error, retry once with a longer timeout, then mark it blocked; don't try hidden routes or bypass access. On synthetic staging only, record the initial state, test approved actions, and clean up records created by the test. For each menu, list purpose, fields, filters, actions, dependencies, permissions and acceptance scenarios, marking each finding as observed, proposed, or unknown. Compare the findings with this inventory and update the phases.
