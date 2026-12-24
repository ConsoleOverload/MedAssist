# MedAssist

Clinic operations and patient care in one app: reception queue and booking, doctor's visit notes,
lab workflow, billing, patient portal and administration.

Node.js, Express and MongoDB on the server; React 18, Vite and Tailwind CSS in the browser. Plain
JavaScript throughout.

## Run it locally

You need Node.js 20 or newer, and MongoDB 6.0 or newer.

```bash
npm install
cp server/.env.example server/.env    # set MONGO_URI, or keep the default for a local MongoDB
npm run seed                          # erases that database and loads demo data
npm run dev                           # website on :3000, API on :5001
```

**No MongoDB installed?** Skip `npm run seed` and run `npm run db:local` in a second terminal. It
starts a temporary MongoDB with the demo data already loaded (the first run downloads about 540 MB).
Everything in it is lost when you stop it.

## Who does what

Each role has one workspace and one job. Nobody but the doctor handles clinical decisions.

| Role | Workspace | Does | Does not |
| :--- | :--- | :--- | :--- |
| Receptionist | Front desk | Registers, books and checks in patients; takes payments | See medical history, prescriptions or results |
| Doctor | Consulting room | Sees patients, writes notes, prescribes, orders tests, signs and releases results | Take payments or manage accounts |
| Lab technician | Laboratory | Collects samples, runs tests, enters results | Sign results or send them to patients |
| Administrator | Administration | Manages accounts, services and fees; reads the audit trail | Open medical records or treat patients |
| Patient | My health | Books visits; sees their own prescriptions, reports and bills | See anyone else's records |

A visit passes from one to the next: reception checks the patient in, the doctor sees them and orders
tests, the lab enters results, and the doctor signs and releases them to the patient.

The exact rules are in one file, `server/src/constants/permissions.js`. Administrators can read the
same list in the app under Accounts and roles. Someone who does two jobs needs two accounts.

Doctors can read every patient's history and sign any lab result, because colleagues cover for each
other. They can write in, sign, prescribe in or move only their own visits.

### Online accounts for patients

New patients sign up by themselves. Someone the clinic already knows, by phone number or email, cannot:
that would split their history in two. Reception checks who they are and chooses "Give online access",
after registering them or on the booking page. This gives a code that works once within seven days,
together with the patient's date of birth, and links the new account to their existing record.

### A visit in about a minute

The doctor's visit screen asks for four things: complaint, diagnosis, medicines and when to come back.
Vitals, lab tests, detailed notes and the AI summary are closed below them until needed.

- Diagnoses are found by everyday words ("sugar", "loose motions"); the ICD-10 code is filled in.
- Medicines are found by name or brand. Dose, timing (1-0-1) and days are tapped, not typed.
- "Repeat" copies the patient's last prescription. "Your usual medicines" is learned from what the doctor
  prescribes, so there is no list to maintain.
- "Sign and print" finishes the visit and opens the prescription for printing.

The lists are in `client/src/constants/diagnoses.js` and `medicines.js`. **A clinician must review both
before real use.** Currency and date style are set in `client/src/constants/clinic.js` (and the currency
again in `server/src/utils/money.js`). Changing the currency does not convert amounts already saved.

### Demo accounts

Created by the seed, and offered as buttons on the sign-in page in development only. Never leave these
passwords in place on a site that others can reach: they are public.

| Role | Email | Password |
| :--- | :--- | :--- |
| Doctor | `doctor@medassist.local` | `DoctorPass123!` |
| Receptionist | `receptionist@medassist.local` | `ReceptPass123!` |
| Lab technician | `labtech@medassist.local` | `LabPass123!` |
| Patient | `patient@medassist.local` | `PatientPass123!` |
| Administrator | `admin@medassist.local` | `AdminPass123!` |

## Commands

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Website and API with live reload |
| `npm test` | API tests, each against its own temporary MongoDB, and website tests |
| `npm run lint` | ESLint for both apps |
| `npm run build` | Production build of the website into `client/dist` |
| `npm start` | API; with `NODE_ENV=production` it also serves the built website |
| `npm run bench -- <label>` | Load test on 50,000 synthetic patients, in a temporary MongoDB |
| `npm run db:local` | Temporary demo database |
| `npm run db:check` | Read-only check for records that would block the unique indexes |

## Where things are

```
server/src
  routes/        URL, permission needed, validator, controller
  validators/    what each request may contain (Zod); anything not listed is dropped
  controllers/   one function per endpoint
  services/      scheduling, lab lifecycle, numbering, sessions, dashboards, AI, audit
  models/        Mongoose schemas and indexes
  middleware/    sign-in, roles, validation, rate limits, errors
  constants/     roles, statuses and other shared values

client/src
  features/      auth, doctor, reception, lab, patient, admin (loaded on demand per role)
  components/    ui (building blocks), shared (patient search, slot picker), print, layout
  constants/     statuses with their labels and colors, vitals ranges, navigation, clinic details
  hooks/         useApi (load data), useAction (save data), useForm
  api/           one HTTP client and the list of endpoints
```

Modules are imported from their own file; there are no `index.js` collections. Only the icons listed in
`client/src/constants/icons.js` are downloaded, so add new ones there (a test checks this).

Every API response has the form `{ success, data, message }`. Lists add `meta` with `page`, `pages`
and `total`; failed validation adds `details` with one message per field.

## Rules the server enforces

- **Roles.** Each route asks for a named permission from `permissions.js`. The account is re-read on every request, so
  deactivating someone takes effect at once, and a deactivated doctor can no longer be booked. The last
  active administrator cannot be deactivated.
- **Passwords.** Everyone can change their own, from the menu under their name. That signs out all their
  other devices at once. There is no way yet to recover a forgotten password.
- **Accounts.** Public sign-up creates patients only. Administrators create staff.
- **Signed visits.** Once a visit is signed, no medicine or AI summary can be added to it. Notes change only
  as an amendment with a reason.
- **Money.** Calculated on the server in whole paise, whatever the browser sends.
- **Booking.** A unique index stops two active appointments for the same doctor, day and time.
- **Lab results.** `ordered`, `sample_collected`, `processing`, `completed_pending_verification`,
  `verified`, `released`, always in that order. The lab does the first four and a doctor the last
  two. Verified results are locked.
- **Patient privacy.** Patients can only query their own records, only released and verified lab
  reports, and only signed visit notes.
- **Audit trail.** Entries can be added and read, never changed or deleted through the app. The
  database user could still alter them, so restrict direct database access too.

## Features you can switch off

Each has a setting in `server/.env.example`.

- **Prescribing safety check.** Compares medicines with the patient's allergies and current medicines
  using fixed rules in `server/src/constants/medicineRules.js`. It warns and never blocks, and says
  "Not checked" for anything it does not know. The list is a short starter set: **a clinician must
  review and extend it before it is relied on.**
- **Nothing gets missed.** Reminds, then escalates, when a critical result is not signed. Lists
  unsigned visits for doctors and unbooked follow-ups for reception. It supports your procedure for
  critical results and does not replace a phone call.
- **Waiting times.** Estimated from each doctor's recent visits and corrected by how earlier
  estimates turned out. Needs 10 finished visits per doctor; before that, only the position shows.
- **Audit seals.** New audit entries are fingerprinted every minute and signed with
  `AUDIT_SEAL_KEY`. "Verify audit trail" finds any later change, even one made in the database. Save a
  receipt outside the system now and then: only that reveals the newest seals being deleted.

## Live updates

Screens do not poll. The server tells each visible tab that "queue" or "lab" changed
(`liveService.js`), and the tab fetches what its user may see. No patient data is in these messages.
This works within one server process. With several, a screen on another server would only catch up on
its fallback refresh, after up to five minutes.

Reminders and seals run inside the server, so they pause while a free hosting plan has it asleep.

## Design tokens

Colors are CSS variables in `client/src/styles/index.css`, and Tailwind offers only those
(`bg-primary`, `text-error`, and so on). Text is Inter; MRNs, accession IDs, vitals and money use
JetBrains Mono through the `data` class; icons are Material Symbols Outlined. Tags have 4px corners,
controls 6px and panels 8px. Panels are separated by hairlines; only what floats has a shadow.

| Token | Hex | Token | Hex |
| :--- | :--- | :--- | :--- |
| `primary` | `#004357` | `secondary` | `#006398` |
| `primary-container` | `#0d5c75` | `secondary-container` | `#5bb8fe` |
| `inverse-surface` | `#213145` | `tertiary` | `#004730` |
| `surface` | `#f8f9ff` | `tertiary-fixed` | `#85f8c4` |
| `surface-container-lowest` | `#ffffff` | `error` | `#ba1a1a` |
| `surface-container-low` | `#eff4ff` | `error-container` | `#ffdad6` |
| `surface-container` | `#e5eeff` | | |

## Deploying

All settings are described in `server/.env.example`. In production the server refuses to start
without `JWT_SECRET` and `REFRESH_TOKEN_SECRET` of at least 32 characters each, and without
`AUDIT_SEAL_KEY` unless `FEATURE_AUDIT_SEALS=false`.

**One server.** Run `npm run build`, then `NODE_ENV=production npm start`.

**Website and API on different domains** (for example Vercel and Render, see `render.yaml`):

- Website: set `VITE_API_BASE_URL` to the API's address.
- API: set `CORS_ORIGIN` to the website's exact address and `COOKIE_SAME_SITE=none`.

Before going live, put your clinic's name and address in `client/src/constants/clinic.js`; they
appear on printed reports, prescriptions and receipts.
