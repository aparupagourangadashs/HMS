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

3. Create the database schema:

   ```bash
   npm run db:migrate   # development
   npm run db:deploy    # staging / production
   ```

4. Seed the first administrator and the master data. The seed is idempotent and never overwrites an existing admin password.

   ```powershell
   $env:SEED_ADMIN_PASSWORD = "<at least 10 characters>"
   $env:SEED_DEMO = "1"        # optional: adds fictional demo patients and bills
   npm run db:seed
   ```

   Sign in as `admin` and change the password from **Password** in the top bar.

5. Run the app. Dates are recorded in Indian time, so set the process time zone:

   ```powershell
   $env:TZ = "Asia/Kolkata"; npm run dev
   ```

   Open http://localhost:3000.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

After adding or renaming routes, run `npx next typegen` before `npm run typecheck`.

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
| Receptionist | Patients, advances and OP billing |
| Pathology | OP billing |

Permissions are defined in `src/lib/permissions.ts` and are checked on the server for every page and action. The matrix is a proposal; confirm it with the hospital before go-live.

## Conventions

- Money is stored as `DECIMAL(12,2)` and handled as integer paise in TypeScript (`src/lib/money.ts`).
- Document numbers (UHID, OP, IP, receipts, bills) come from a per-year sequence table, for example `OP26000001`.
- Masters are deactivated, not deleted, once they are referenced.
- Corrections to issued bills require a reason and are written to the audit log.
