# CarePoint HMS

Hospital management system for outpatient registration, inpatient admission, advances, OP billing, discharge billing and reports. Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, Auth.js (next-auth 5), Prisma 7 and MySQL. The UI is designed for desktop screens.

The phased plan, menu inventory, open questions and the reusable review prompt are in [docs/hms-implementation-plan.md](docs/hms-implementation-plan.md).

## Requirements

- Node.js 22
- MySQL 8 or later (or MariaDB 10.6+)

## Setup

1. Install dependencies (this also generates the Prisma client):

   ```bash
   npm install
   ```

2. Create a `.env` file in the project root with these keys:

   | Key | Purpose |
   | --- | --- |
   | `DATABASE_URL` | MySQL connection string, for example `mysql://hms:<password>@localhost:3306/hms` |
   | `AUTH_SECRET` | Session signing secret; generate with `npx auth secret` |
   | `AUTH_TRUST_HOST` | `true` when running behind a proxy or on localhost |
   | `HOSPITAL_NAME`, `HOSPITAL_ADDRESS`, `HOSPITAL_PHONE` | Printed on receipts and bills |
   | `APP_URL` | Public application origin used in password-reset links, e.g. `https://hms.example.com` |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | SMTP server and sender used for password-reset emails |
   | `SMTP_SECURE` | Optional `true`/`false`; defaults to `true` on port 465 and `false` otherwise |
   | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION` | Meta Cloud API credentials, sender phone-number ID and Graph API version for WhatsApp campaigns |
   | `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE` | Approved Meta template name and language code |
   | `WHATSAPP_TEMPLATE_COMPONENTS` | Optional JSON array defining the template's Meta components and parameter placeholders |

   Add and replace these safe placeholders in your local `.env`:

   ```dotenv
   APP_URL="http://localhost:3000"
   SMTP_HOST="smtp.example.com"
   SMTP_PORT="587"
   SMTP_SECURE="false"
   SMTP_USER="your-smtp-username"
   SMTP_PASSWORD="replace-with-smtp-password"
   SMTP_FROM="CarePoint HMS <no-reply@example.com>"
   ```

   Use your deployment's public HTTPS origin for `APP_URL` in production. Never put real credentials in documentation or commit them.

3. Create the database schema:

   ```bash
   npm run db:migrate   # development
   npm run db:deploy    # staging / production
   ```

4. Add each staff member's email address under **Masters → Users** to enable password recovery for that account. Reset links expire after 30 minutes and can only be used once. Requests are limited to three per account per hour.

5. Seed the first administrator and the master data. The seed is idempotent and never overwrites an existing admin password.

   ```powershell
   $env:SEED_ADMIN_PASSWORD = "<at least 10 characters>"
   $env:SEED_DEMO = "1"        # optional: adds fictional demo patients and bills
   npm run db:seed
   ```

   Sign in as `admin` and change the password from **Password** in the top bar.

6. Run the app. Dates are recorded in Indian time, so set the process time zone:

   ```powershell
   $env:TZ = "Asia/Kolkata"; npm run dev
   ```

   Open http://localhost:3000.

## Calculator

Use the calculator icon in the header to check calculations without leaving the current page. It supports keyboard input, evaluates operations in entry order, and rounds results to at most 10 decimal places.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

After adding or renaming routes, run `npx next typegen` before `npm run typecheck`.

## Campaigns

Administrators and receptionists can send email or WhatsApp messages to selected or all patients and active doctors, and can add email addresses or mobile numbers manually. Add email addresses in patient registration/admission or under **Masters → Doctors**. Email uses the SMTP settings above. Configure the Meta Cloud API settings in the deployment environment; do not commit credentials.

Set `WHATSAPP_API_VERSION` to the supported Graph API version, such as `v22.0`. For template messages set `WHATSAPP_TEMPLATE_NAME` and `WHATSAPP_TEMPLATE_LANGUAGE` to the exact approved name and language, for example `en_US`. Without `WHATSAPP_TEMPLATE_COMPONENTS`, each entered parameter becomes a text parameter in the body, in order. For other approved layouts, configure `WHATSAPP_TEMPLATE_COMPONENTS` as a JSON array matching Meta's template components. Use `{{1}}`, `{{2}}`, etc. in string values to substitute the ordered lines entered on the campaign screen. For example:

```dotenv
WHATSAPP_TEMPLATE_COMPONENTS='[{"type":"body","parameters":[{"type":"text","text":"{{1}}"}]}]'
```

Match the approved template exactly, including any header or button components. A template only allows custom text where Meta approved a suitable parameter. Free-form WhatsApp messages are generally limited to an open customer-service window. Meta requires recipients to have opted in; staff are responsible for consent and must not include sensitive medical information.

Sending is interactive and sequential: keep the page open until finished. Results are not saved and a browser close or server interruption can stop a campaign. The screen reports provider acceptance, rejection or an uncertain result, not final delivery; check uncertain results before retrying to avoid duplicate messages. Duplicate addresses are sent only once per campaign, and selected contacts without the relevant address are skipped with a warning.

## Help center and demonstration data

The floating **Help center** button is available after sign-in. It explains the menus, example outpatient and inpatient flows, reports and roles.

To add the separate, clearly labeled fictional showcase dataset to the current `DATABASE_URL`, run:

```powershell
$env:CONFIRM_DEMO_DATA = "1"
npm run db:seed-demo
```

This adds fictional payments and an occupied demo bed alongside existing records; they affect dashboard totals, reports and bed availability. Never use it against a production database. The command refuses to run if its `DEMO` namespace already exists and does not change existing records or the administrator password.

## Roles

| Role | Access |
| --- | --- |
| Administrator | Everything, including masters, staff users, bill returns, final-bill corrections and removing admissions entered by mistake |
| Accountant | Patients, advances, OP billing, discharge and reports |
| Receptionist | Patients, advances, OP billing and campaigns |
| Pathology | OP billing |

Permissions are defined in `src/lib/permissions.ts` and are checked on the server for every page and action. The matrix is a proposal; confirm it with the hospital before go-live.

## Conventions

- Money is stored as `DECIMAL(12,2)` and handled as integer paise in TypeScript (`src/lib/money.ts`).
- Document numbers (UHID, OP, IP, receipts, bills) come from a per-year sequence table, for example `OP26000001`.
- Masters are deactivated, not deleted, once they are referenced.
- Corrections to issued bills require a reason and are written to the audit log.
