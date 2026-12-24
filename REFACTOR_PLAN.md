# Refactor plan: `refactor/medassist-v2`

Completed. Line numbers refer to the starting commit, `7273e69`.

## Baseline

| Measure | Value |
| :--- | :--- |
| Tracked files | 232 |
| TypeScript files, configs or direct packages | 0 (removed in an earlier refactor) |
| Direct dependencies | 6 root, 12 server, 9 client |
| Tests | 100 pass (90 server, 10 client); lint clean; 0 known vulnerabilities |
| First JavaScript file | 225.6 kB (74.3 kB compressed), libraries and app code in one file |
| Doctor area | 70.0 kB (23.5 kB compressed) in one file |
| Icon font | 1,115 kB for about 90 icons |

## Phase 2: JavaScript only, and one place per thing

- [x] Confirm no `.ts`, `.tsx`, `.d.ts`, `tsconfig*`, `tsc` or direct TypeScript package
- [x] Remove the `components/ui/index.js` barrel; import each component from its own file
- [x] Rename `api/index.js` and `constants/index.js`, which hold real code, so no `index.js` looks like a barrel

`@types/*` entries that remain in `package-lock.json` belong to Mongoose, Vite's React plugin and ESLint.
They cannot be removed without removing those packages. Nothing in this repository uses them.

## Phase 3: backend

Security and clinical integrity
- [x] `prescriptionController.js:99`, `labController.js:59`: `doctorId` from the request decides who ordered. Use the signed-in doctor only
- [x] `prescriptionController.js:101`: prescriptions can be added to a signed visit, or another doctor's. Require the doctor's own unsigned visit
- [x] `encounterController.js:141-173`: an AI summary can be created or approved after signing, including when the visit is signed while the text is being generated. Check and write in one step
- [x] `encounterController.js:16-139`, `appointmentController.js:199`: a doctor can write to, sign or move another doctor's visit. Make these own-only and say so in `permissions.js`; reading stays clinic-wide
- [x] `userController.js:93`: deactivating a doctor's account leaves them bookable. Update the doctor record too
- [x] `env.js:48`: a missing `AUDIT_SEAL_KEY` silently turns sealing off in production. Refuse to start
- [x] `patientRoutes.js:58`: the pre-visit summary borrows the "write notes" permission. Give it its own

Data
- [x] `billingController.js:52`, `labController.js:58`: linked visits are not checked against the patient
- [x] `authController.js:68`: sign-up makes a second record for someone the clinic already knows. Refuse, and let reception hand out a one-time code that links the account to the existing record
- [x] `patientController.js:56`: sending the registration form twice at once can create two patients
- [x] `schedulingService.js:137`: a walk-in at 23:59 gets a visit that ends when it starts
- [x] `billingController.js:21`: money is rounded as decimals. Calculate in whole paise
- [x] `aiService.js:39`: the summary claims "on room air" and leaves out temperature, weight, height and BMI
- [x] `Patient.js` address: country defaults to USA

Speed and robustness
- [x] `missedCareService.js:76`: loads every later appointment, with no date limit
- [x] `patientController.js:215`: "more history" can be wrong when a page is exactly full
- [x] `encounterController.js:24`: loads whole patient records where a few fields are used
- [x] `index.js`: no handling of unhandled rejections or a busy port; shutdown can hang
- [x] `db.js`: connection pool left at 100
- [x] No general rate limit; the paid AI endpoints can be called without limit
- [x] A malformed ID in the address answers 422; use 400

## Phase 4: frontend

- [x] `api/client.js:97`: when a session ends, live updates retry forever and nobody is asked to sign in
- [x] `api/client.js:40`: requests have no time limit and are never cancelled
- [x] `useAction.js:14`: while one row is saving, a click on another row is silently ignored
- [x] `MyWaitCard.jsx:14`: state set during render
- [x] `EncounterEditor.jsx:193`: guard against printing an empty sheet
- [x] `AiSummary.jsx`: offers approval after signing; remind before signing instead
- [x] Invoice form adds up decimals; calculate in whole paise
- [x] Load only the icons in use; separate library code from app code; load the visit screen on demand
- [x] Admin: no trends. Add visits and payments for the last 14 days
- [x] Patient: show the amount due, not only the number of bills
- [x] Lab: six-stage bar with live counts
- [x] Design: 4-6 px controls, 8 px panels, hairlines instead of shadows, square tags instead of pills, compact figures instead of large cards, role and date in the top bar, `/` to search

## Phase 5: verification

- [x] Tests for every backend fix; lint; build; audit
- [x] All five roles in a real browser, desktop and phone, with a clean console
- [x] Bundle sizes and server memory, before and after
- [x] Commit authorship

Found while verifying, and fixed
- [x] Printed lab reports left the signatures alone on a second page, without the patient's name

## Results

| Measure | Before | After |
| :--- | :--- | :--- |
| Icon font | 1,115 kB | 10 kB |
| App code changed by a release (compressed) | 74.3 kB | 15.4 kB, with libraries cached apart (60.2 kB) |
| Doctor dashboard code (compressed) | 23.5 kB | 8.3 kB, and 16.5 kB more for the visit screen |
| Tests | 100 | 120 |
| Server memory, idle | 86 MB | 87 MB (no real change) |
| Typical response, 8 at a time | 28 ms | 28 ms (no real change) |

Memory and response times were measured on this computer with the small demo database.

## Before deploying

- `AUDIT_SEAL_KEY` must be set on the server, or it will not start. Never change a key that is in use.
- A doctor deactivated before this version stays bookable until the account is activated and deactivated once more.
- New indexes build by themselves at the first start. Nothing stored is changed.

## Looked at and left alone

- `EncounterEditor.jsx` "last prescription goes stale": it does not. That shortcut skips prescriptions from the open visit, and issuing one is the only thing that changes there.
- `schedulingService.js` "walk-in on a future date": cannot happen through the API, which always uses today. The unused date argument goes, so it cannot start to.
- `maxPatientsPerDay` is stored but not enforced, and no screen sets it. Enforcing the default of 16 would refuse bookings the clinic accepts today.
- A unique index on phone numbers: families share phones, and existing duplicates would stop it from building.
- Stored amounts stay in rupees with two decimals. Converting them would rewrite every invoice for no gain in accuracy.
- The stored lab stage `processing` keeps its name; it is shown as "In processing".
