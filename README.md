# CFRSI Learn

**CFRSI** stands for **Centre for Future Ready Skilling and Innovation**, an initiative of Dr. Reddy’s Foundation. CFRSI Learn is a free coding education platform: courses, reference docs, quizzes and exercises, a sandboxed code judge, a problem library with a DSA roadmap, assessments and contests, community and projects, an optional AI assistant, certificates, notifications, gamification and admin tools. It has no payments, subscriptions, premium tiers or advertisements.

## This is the learner app (users only)

CFRSI is split into two separate Next.js apps that share one PostgreSQL database:

| App | Who uses it | Default port | Folder |
|---|---|---|---|
| **CFRSI Learn** (this app) | Learners: courses, DSA and System Design labs, Big-O lab, practice, playground, progress | 3000 | `CFRSI-Learn` |
| **CFRSI Admin** | Staff only: users, content, moderation, enrollments, documents, certificates, audit, settings | 3001 | `CFRSI-Admin` |

**This app has no admin or instructor screens or APIs.** Staff accounts sign in to the admin app instead.

### User accounts (default mode)

Anyone can create an account at `/register`, verify the email, and sign in at `/login`. Progress is stored per account.
Visitors who are not signed in are sent to `/login` and brought back to the page they asked for.

* In development, when no email provider is set (`EMAIL_API_KEY`), new accounts are verified automatically. In production the emailed link is always required.
* `ALLOW_LOCAL_REGISTRATION=0` closes self-service sign-up.
* The database schema is owned by this app: run `npx prisma db push` and `npm run db:seed` here (the seed creates the first admin account that the admin app signs in with).

### Portal mode (optional)

Set `LEARN_REQUIRE_ADMISSION=1` to switch on the admission gate described below: learners can then only enter through the CFRSI portal, `/register` is closed, and visitors without a session are sent to the portal. Leave it unset for ordinary user accounts.

## Portal mode: CFRSI Learn for admitted students

CFRSI Learn is the second half of a two-part system. The **CFRSI portal** (the public homepage, program registration, admin panel and student login, in the separate `cfrsi_portal` project) is the authority on who is admitted. This app only opens for students the portal currently lists as **Admitted**, and for CFRSI staff.

```
cfrsi.in (portal)                                     learn.cfrsi.in (this app)
 student registers  ->  admin sets status "Admitted"
 student signs in   ->  dashboard shows "Open CFRSI Learn"  --signed one-time token-->  POST /sso
                                                                                          verify, create/refresh the student,
                                                                                          approve enrolment, start a session
 admin withdraws admission  <---- signed check every PORTAL_RECHECK_SECONDS ---- /gate re-confirms before access continues
```

**What is enforced, and where**

| Layer | Rule |
|---|---|
| `src/middleware.ts` | Every page except the public list (`src/lib/portal/paths.ts`) needs a session; visitors without one are sent to the portal login. A signed-in user also needs a gate cookie that is at most 2 minutes old, otherwise the request goes through `/gate`. |
| `/gate` | The authoritative check. Staff pass. A student passes only if the portal confirms they are admitted (re-asked when the last answer is older than `PORTAL_RECHECK_SECONDS`). If the portal is unreachable the last answer is trusted for `PORTAL_GRACE_SECONDS`, then access stops. |
| `getSessionUser()` | Every API and server page that identifies the user re-checks the stored admission state in the database. |
| `/sso` | Accepts only a token signed with `PORTAL_SSO_SECRET`: HMAC-SHA256, 60-second lifetime, single use (`SsoReplay`), correct issuer and audience. |
| `/register`, `/api/auth/register` | Closed. Students apply on the portal. |
| `/login` | Staff sign-in (instructors, administrators) with email and password. Students have no password here. |

**Account safety.** The portal does not verify that a registrant owns the email they typed. So portal sign-in can only ever create or refresh a **student** account linked to that portal registration. If the email already belongs to any other Learn account (staff, or a student account not linked to the portal), sign-in is refused with "contact CFRSI" instead of linking. An admin must resolve such conflicts by hand.

**Set-up**

1. Choose the domains: the portal on `https://cfrsi.in`, this app on `https://learn.cfrsi.in` (change `PORTAL_URL`, `AUTH_URL` and the portal's `LEARN_URL` if yours differ).
2. Generate one secret and put the **same value** in both apps: `openssl rand -base64 48` -> `PORTAL_SSO_SECRET`. Set `AUTH_SECRET` here as well (it also signs the short-lived gate cookie).
3. Apply the new tables (`PortalLink`, `SsoReplay`): `npx prisma db push` (this project has no `prisma/migrations` folder). They only add tables; nothing existing is changed.
4. Run `npm run db:seed` as before for staff accounts. Students need no seeding: they appear on first sign-in from the portal.
5. In the portal admin, open a student and set the status to **Admitted**. The student's dashboard then shows **Open CFRSI Learn**.

A student's Learn course is created from the portal program on first sign-in (`AI` becomes "Artificial Intelligence (AI)", `ML` becomes "Machine Learning (ML)") and left to instructors to fill with modules; it is never overwritten afterwards.

**What has and has not been verified.** Tested (`npm test`, `tests/portal/`, 62 tests): token verification against tokens minted by the real portal code, every tamper/expiry/replay case, the access rules, the gate cookie, the middleware decisions, and the provisioning and withdrawal logic against an in-memory store (including the email-collision and staff-account cases, which were checked by deliberately breaking each rule and watching the tests fail). **Not run here:** the Prisma adapter (`src/lib/portal/prisma-store.ts`) and the new schema, because Prisma's engine could not be downloaded in the sandbox; and the full browser flow (portal -> `/sso` -> session -> `/gate`), which needs Postgres and both apps running. Do one manual end-to-end pass before go-live: admit a test student, click **Open CFRSI Learn**, browse, then set the status back and confirm access ends within `PORTAL_RECHECK_SECONDS`.

## Read this first: what is verified

**Nothing in this repository has been through `npm install`, `npm run typecheck`, `npm run build`, `npm test`, Prisma migration, Docker or Playwright.** Every build session so far had no network, no database and no Docker, so build-prompt rule 13 is **not satisfied** and "Done" below means "written", except where a row says what was actually executed.

Executed so far:
- `npm run judge:test`: 59 pass, 0 fail (re-run in the latest session).
- Earlier sessions (see the Phase 2/4/5 and Phase 3 sections below): dependency-free logic tests via a throwaway vitest shim, a fake-Prisma seed run, and an HTTP end-to-end run of the judge without Docker.
- Latest session: Node syntax checks (type stripping) of the new TypeScript files and of `prisma/seed.mjs`. That checks syntax only, not types.

First thing to do on a machine with network: run the commands under "Verify everything" and fix what they report. Expect some type errors; none of the app code has seen `tsc`.

## Status by phase

| Phase | State |
|---|---|
| 1 Core platform | Code written; password reset, change password, profile, settings, privacy, theme and account deletion added in the latest session. Not run. |
| 2 Learning content and assessment | Code written, logic tests run earlier. Not run end to end. |
| 3 Sandboxed execution | Code written; judge unit tests pass (59). **Docker security tests have never run; this phase is not complete until they pass.** |
| 4 Problems and DSA roadmap | Code and 23 problems written, data cross-checked earlier. Not run against Docker. |
| 5 Assessments and contests | Code written, scoring logic tested earlier. Not run end to end. |
| 6 Community and projects | Code present (`src/lib/community`, `src/lib/projects`, `src/lib/storage`, routes, pages, tests). **Not audited or run in the latest session**; treat as unverified. |
| 7 AI, certificates, notifications, admin | Code present (`src/lib/ai`, `certificates`, `notifications`, `gamification`, `admin`, `search`, admin and instructor pages, tests). **Not audited or run in the latest session**; the nine Playwright journeys are written (see below) but not run. |
| 8 Production and deployment | `Dockerfile`, `docker-compose.yml`, security headers and `.dockerignore` written. **Not run.** No committed migrations, so `docker compose` cannot create the schema yet (see below). |

### Phase 1 items, updated

| Item | Status | Notes |
|---|---|---|
| Password reset request and confirm | Written, not run | `/forgot-password`, `/reset-password`, `POST /api/auth/password-reset` (+`/confirm`). Single-use hashed token, 1 hour expiry, same response for unknown emails, rate limited per address and per email. |
| Change password | Written, not run | `/settings`, `POST /api/account/password`. Verifies the current password. Existing sessions are JWT-based and are **not** revoked on change. |
| Profile page and API | Written, not run | `/profile`, `PUT /api/account/profile`. Username uniqueness checked, plus the unique index as a backstop. Replaces the old browser-local demo (`ProfilePanel` is now unused). |
| Settings: theme and privacy | Partial | Preferences are saved and the privacy toggle works. **Tailwind dark mode is not configured, so choosing Dark stores the preference but does not restyle the app.** Needs `darkMode: "class"` plus `dark:` styles. |
| Account deletion | Written, not run | `POST /api/account/delete`. Needs password and typing DELETE. Relies on the schema's `onDelete: Cascade` relations (not exercised). The last SUPER_ADMIN cannot delete themselves. |
| Sample student in seed | Done (syntax-checked) | Only when `SEED_STUDENT_EMAIL` and `SEED_STUDENT_PASSWORD` are set; never in production; never overwrites. |
| Auth emails use the provider abstraction | Done (not run) | `src/lib/email.ts` now delegates to `src/lib/email/provider.ts`. Production without `EMAIL_API_KEY` and `EMAIL_FROM` refuses to send rather than dropping links. |
| Validation tests for the new schemas | Written, not run | `tests/account-validation.test.ts`. |
| Service-level tests for reset, change password, deletion | **Not started** | |
| Real lesson content for the five Phase 1 starter courses | **Not started** | Still one-sentence lessons. The DSA course has real content. |
| Playwright register, log in, enroll, complete | Written, not run | See below. |

### Phase 8 items

| Item | Status | Notes |
|---|---|---|
| Web `Dockerfile` (multi-stage, standalone output, non-root) | Written, not built | `next.config.ts` sets `output: "standalone"`. |
| `docker-compose.yml`: PostgreSQL, web, judge | Written, not run | Judge is on an internal network with no published port. No Redis: rate limiting is still in-memory per process. |
| Database migrations | **Missing** | There are no committed migrations. On a machine with network run `npx prisma migrate dev --name init` and commit `prisma/migrations/`. Until then the `migrate` service in compose has nothing to apply. |
| Security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy, nosniff, Permissions-Policy) | Written, not run | CSP allows `'unsafe-inline'` scripts (Next.js bootstrap) and `cdn.jsdelivr.net` for Monaco. Verify the playground preview iframe and Monaco still work under it; tighten with a nonce and self-hosted Monaco afterwards. |
| Health check | Partial | `/api/health` reports the app is up; it does not check the database. |
| Review of every API route for authorization and validation | **Not started** | |
| `npm audit` | **Not started** | Needs network. |
| Privacy-conscious logging | Partial | Judge logs are allow-listed and tested. Web app logging was not reviewed. |
| Backup and restore | **Not started** | Planned commands, **untested**: `docker compose exec -T db pg_dump -U cfrsi_learn -Fc cfrsi_learn > backup.dump` and `docker compose exec -T db pg_restore -U cfrsi_learn -d cfrsi_learn --clean --if-exists < backup.dump`. Do not rely on them until you have restored into a scratch database and checked the data. |

## Using Supabase

1. Supabase dashboard, **Connect**: copy the **Transaction pooler** string (port 6543) into `DATABASE_URL` and append `?pgbouncer=true`. Copy the **Direct connection** string (port 5432) into `DIRECT_URL`; use the **Session pooler** string instead if your network has no IPv6. URL-encode special characters in the password.
2. `npx prisma generate`, then `npx prisma migrate dev --name init`, then `npm run db:seed`.
3. Run `scripts/supabase-enable-rls.sql` once in the Supabase SQL editor (and again after adding tables). The app connects straight to Postgres and never uses Supabase's REST API, so this only closes that API to the public anon key.
4. Login is the app's own Auth.js, not Supabase Auth. For uploads on a host without a persistent disk, create a **private** bucket and set `STORAGE_DRIVER="supabase"`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server-only secret) and `SUPABASE_STORAGE_BUCKET`. The storage driver is covered by unit tests with a fake `fetch` but has never talked to real Supabase.

**Schema note.** Prisma requires every enum value on its own line. The schema had one-line enums that failed `prisma validate` (159 errors); they are now converted. A static checker I wrote found no structural errors (types, relations, defaults), but I could not run `prisma validate` here, so run it first.

## Enrollment approval, documents and the homepage

**What changed.** Students now *apply* to a course; a teacher (for courses they own) or an admin approves or rejects. Lessons, progress tracking, certificates and course materials open only after approval. Students can withdraw a request or leave a course from the course page, and the dashboard shows each course as waiting, approved or not approved.

**Teacher documents with AI review and admin approval.** Teachers (and admins) add a syllabus, notes or assignment to a course at `/instructor/materials` (Markdown text, or a pdf, txt, md, zip, png, jpg or json file up to 5 MB). If an AI provider is configured, text content gets an advisory review; otherwise the document is marked "AI not configured" and goes straight to the admin queue. Nothing is simulated. PDFs and images cannot be read by the AI (no PDF parser is installed), so they are reviewed by hand. An admin approves or rejects at `/admin/documents`; only approved documents appear for students at `/materials` (approved syllabi are open to any signed-in user, other kinds to approved-enrolled students). AI text is never shown to students.

**Homepage.** The student, teacher and admin counts, the course list and the problem list come from the database. Nothing is hard-coded.

**Demo cohort.** Set `DEMO_USERS_PASSWORD` and run `npm run db:seed` to create 5 teachers, 2 admins (plus the initial super admin, so 3 admin accounts) and 30 students, all enrolled and approved, with each course assigned a teacher and given an approved syllabus. The accounts are `teacher01` to `teacher05`, `admin01`, `admin02` and `student01` to `student30` at `@demo.cfrsi-learn.local`, all with that password. It refuses to run in production.

**Database change.** `Enrollment` gained a status, and `CourseDocument` is new, so run a fresh `npx prisma migrate dev` (there are still no committed migrations).

**Not verified / known gaps.** None of this has been type-checked, built or run against a database. Rules tests pass (enrollment, documents, permissions: 140 cases via a throwaway shim, since dependencies could not be installed); service and API tests do not exist yet. The sidebar shows the teacher and admin links to everyone (the pages refuse non-staff, but the links are not hidden). Only one teacher owns a course; there are no co-teachers. Course ownership is assigned by the seed, and there is no screen yet for an admin to assign a teacher to a course.

## Sandbox (judge) integration

How it fits together: the web app never runs user code. `src/lib/judge/client.ts` sends one HTTP job per test to the judge (`JUDGE_URL`, bearer `JUDGE_TOKEN`); the judge starts a fresh locked-down container per job from the `cfrsi-learn-runner:1` image (no network, read-only root, CPU/memory/process/time limits, non-root). With `JUDGE_URL` empty every Run, Submit and playground action returns a clear 503 "code execution is not configured"; there is no in-process fallback.

Everything that executes code goes through it: problem **Run** and **Submit**, contest submissions, and the playground. Supported languages: JavaScript, Python, SQL.

Check the wiring on a machine with Docker (this has never been run for real):

```bash
npm run judge:build-runner
JUDGE_TOKEN="<secret>" npm run judge:start            # or: docker compose up -d judge
JUDGE_URL=http://127.0.0.1:4000 JUDGE_TOKEN="<secret>" npm run judge:smoke
curl https://cfrsi.in/api/health/judge           # from the web app: ok / not_configured / unreachable / docker_unavailable
```

`judge:smoke` runs sample programs in each language, then checks that a compile error is reported, an infinite loop is killed and network access is blocked. It exits non-zero on any failure. I only exercised the script against a stub server, to confirm it passes and fails correctly; it has not run against a real judge.

**Not integrated: C, C++, Java, Go, Rust, C#, PHP, TypeScript and the other languages in your roadmap.** The build prompt allows a language only with its own tested isolation profile, and Docker was unavailable to build and test one, so adding them would be unverified. Each needs: a compile-then-run step in `judge/runner/runner.mjs`, the toolchain in `judge/runner/Dockerfile`, an entry in `SUPPORTED_LANGUAGES` (`src/lib/judge/types.ts`) and the judge's validator, starter code in the seed, and the security and language tests passing in Docker.

## Verify everything

```bash
npm install
npx prisma generate && npx prisma validate
npx prisma migrate dev --name init        # then commit prisma/migrations
INITIAL_ADMIN_EMAIL=you@example.com INITIAL_ADMIN_PASSWORD=change-me-1 \
  SEED_STUDENT_EMAIL=student@example.com SEED_STUDENT_PASSWORD=student-pass-1 npm run db:seed
npm run typecheck
npm test
npm run build
npm run judge:test
npm run judge:build-runner && npm run judge:test:integration   # needs Docker; a failure here blocks Phase 3
```

### Running the end-to-end tests

`npm install` then `npx playwright install chromium`. Seed with the admin and student variables above, export the same four variables (`INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, `SEED_STUDENT_EMAIL`, `SEED_STUDENT_PASSWORD`) in the shell, then `npm run e2e`. Set `E2E_JUDGE=1` with the judge running to include the coding journey. Registration plus email verification through the logged link is not automated (the spec logs in with seeded, pre-verified accounts). Journeys 6 (project submission) and 8 (issue then verify a certificate) are marked `fixme` because they need a seeded project and a completed course. The selectors are guesses against the current markup and will likely need adjusting.

### Manual setup steps

1. Create PostgreSQL, set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL` in `.env` (see `.env.example`; in production `AUTH_URL=https://cfrsi.in`).
2. Choose `JUDGE_TOKEN` (16+ characters) for the web app and the judge.
3. Optional: `EMAIL_API_KEY` and `EMAIL_FROM` (Resend) for real email; `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` for the AI assistant. Without them email is printed to the server log (development) and the AI page shows "not configured".

## New dependency

`@playwright/test` (dev only) for the end-to-end journeys the build prompt requires.

---

## Run locally

Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm run dev
```

Production runs at https://cfrsi.in. While developing, open the address `npm run dev` prints, and set `AUTH_URL` in `.env` to that address so emailed links and certificates point at it (the default is `https://cfrsi.in`).

## Database setup

1. Create a PostgreSQL database.
2. Copy `.env.example` to `.env` and configure `DATABASE_URL`.
3. Run:

```bash
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

## Next development milestones

1. Authentication, role-based access and profile management.
2. Course/lesson CMS, database-backed learning and progress.
3. Secure sandboxed code runner and submission judge.
4. DSA problem library, editorials and interview plans.
5. Assessments, contests and certificates.
6. Projects, community and moderation.
7. AI assistance and career tools.
8. Organizations, analytics, security hardening and deployment.

See `docs/COMPLETE_FEATURE_SPECIFICATION.md` for the full product specification.

## Phase 1 status (core platform) — partial

Verification in the environment where this code was written: **none of the TypeScript, Prisma, build, or test commands were executed** (no network access, no installed dependencies, no database). The only executed check was a Node run of `src/lib/password.ts` and a syntax check of `prisma/seed.mjs`. Every "Done" row below means the code was written; run the commands at the bottom to verify.

| Item | Status | Notes |
|---|---|---|
| Prisma schema: six roles, profile fields, `AuthToken` | Done (not generated) | Run `prisma generate` and create a migration. |
| Password hashing (scrypt, no extra dependency) | Done, runtime-checked | `src/lib/password.ts`. |
| Single-use hashed tokens | Done (not tested) | SHA-256 hashes stored; a new token invalidates older ones. |
| Zod validation for auth, profile, progress | Done (unit tests written, not run) | `src/lib/validation/`. |
| Register page and `POST /api/auth/register` | Done (not run) | Same response for existing and new emails. |
| Email verification `GET /api/auth/verify` | Done (not run) | Link is printed to the server log in development. |
| Login page and Auth.js credentials login | Done (not run) | Refuses login until email is verified. Uses one generic error message. |
| Route protection middleware | Done (not run) | `/dashboard`, `/profile`, `/progress`, `/settings`, `/admin`. |
| Logout | Done (not run) | On the dashboard. |
| Dashboard from database | Done (not run) | Enrolled courses, real per-course completion. Streak and XP show "Planned for Phase 7". |
| Course pages `/learn/[slug]` and lesson pages | Done (not run) | Read from the database. Show only published courses. Markdown rendering via react-markdown. |
| Enroll and unenroll `POST`/`DELETE /api/enrollments` | Done (not run) | Published courses only. Unenroll keeps progress. |
| Lesson progress `POST /api/progress` | Done (not run) | Requires enrollment, checked on the server. |
| Initial admin via env vars in seed | Done (syntax-checked) | Never overwrites an existing account. |
| Email provider abstraction | Partial | Console provider only. Production throws until a real provider exists. |
| Password reset (request and confirm) | **Not started** | Token model exists. No pages or routes yet. |
| Change password, account deletion | **Not started** | |
| Profile and settings pages and APIs | **Not started** | `/profile` currently returns 404. |
| Lesson-slug routing | Limitation | Lesson slugs are unique per module, not per course. The first match is used. |
| Playwright end-to-end test | **Not started** | |
| Unit and integration tests for the new routes | **Not started** | Only validation and password tests are written. |

### Known issues to resolve before relying on this

- The existing static page at `src/app/learn/html-css/page.tsx` takes precedence over the database-backed `/learn/[slug]` route for that slug. Remove or rename it when the static catalog is replaced.
- The app shell (sidebar and topbar) wraps the login and register pages. Move auth pages into a route group with their own layout later.
- Forms use plain React state rather than React Hook Form. The spec lists React Hook Form, so add it in Phase 2 or change the spec.

### Commands to verify Phase 1

```bash
npm install
npx prisma generate
npx prisma migrate dev --name phase1_auth
INITIAL_ADMIN_EMAIL=you@example.com INITIAL_ADMIN_PASSWORD=change-me-1 npm run db:seed
npm run typecheck
npm test
npm run build
```

Set `AUTH_SECRET` (for example `openssl rand -base64 32`), `AUTH_URL`, and `DATABASE_URL` in `.env` first. Then register at `/register`, copy the verification link from the server console, open it, and log in at `/login`.

---

# Phases 2, 4 and 5

## What was and was not verified

This work was written in an environment with **no network access, no installed dependencies and no database**.
`npm install`, `prisma generate`, `npm run typecheck`, `npm run build`, `npm test` and Playwright could **not** be run,
so build-prompt rule 13 is **not satisfied**. Treat every row marked "written, not run" as unverified until you run the commands at the end.

What *was* executed here:

- 96 unit tests for the dependency-free logic (quiz scoring, answer-leak whitelist, exercise checking, reference search ranking, judge verdict logic with a test double, hidden-test protection, roadmap progress, contest scoring and penalties, time boundaries, order-independence of simultaneous submissions, rate limiter). They were bundled with esbuild and run on Node's built-in test runner through a throwaway shim for `vitest`. The shim is not part of the repo; under `npm test` they run on real vitest. Result: 96 pass, 0 fail.
- Strict `tsc` over those same dependency-free modules: no errors.
- The seed script run twice against an in-memory fake Prisma client that checks every field name, type, enum value, required field and unique key against `schema.prisma`. Both runs succeeded and the second changed no row counts (idempotent).
- All 23 problems: the reference solutions that produce every expected output were cross-checked against independent brute-force implementations on random small inputs, and every starter file was syntax-checked in Python and Node.
- Every Python and JavaScript snippet in the seeded exercises and quiz answers that can be run was run to confirm the stored answer.

Not executed: Prisma schema validation and migration, every route handler and page, every test that mocks Prisma, Zod schemas, the Next build.

## Status table

| Item | Status | Evidence / what is missing |
|---|---|---|
| **Phase 2** | | |
| Quizzes: four question types, time limit, pass mark, retake limit, randomised order | Done (logic run; service, API and UI not run) | Scoring, ordering and deadline rules tested. Attempt service tests written with mocked Prisma. |
| Server-side scoring; answers never sent before submission | Done (logic run; routes not run) | `toPublicQuestion` whitelist tested. The old `/api/quizzes` route leaked `explanation`; it was rewritten and no longer returns questions at all. |
| Results page: score, per-question explanation, attempt history | Done (not run) | `/quiz/attempt/[id]`, `/quiz/[slug]`. |
| Exercises: fill in code, fix the error, predict output; auto-check or self-check | Done (checker run; routes and UI not run) | 16 seeded. Self-check exercises reveal a reference solution; auto exercises reveal it only after a correct answer or an attempt. |
| Reference library, seven technologies, full entry structure | Done (not run) | 21 original entries (three per technology). |
| Database-backed search with tag filters | Done (ranking run; query not run) | Prisma `contains` filter, then in-memory ranking over at most 300 candidates. |
| Bookmarks for lessons and reference entries, shown on the dashboard | Done (not run) | |
| Phase 2 tests | Partial | Unit tests run. Mocked-Prisma service tests, validation tests: written, not run. No integration tests against a real database. |
| **Phase 4** | | |
| 23 original problems (20 library, 3 contest-only), public and hidden tests | Done (data verified) | 256 tests generated by `scripts/build_problem_data.py` from reference solutions. No statement or test comes from another platform. |
| Run (public tests) and Submit (public and hidden tests) | Done in code; **not yet run against Docker** | Needs the Phase 3 judge (now written, see below). Without `JUDGE_URL` both return 503 "code execution is not configured". There is no in-process fallback by design. |
| All seven statuses and per-test results without hidden data | Done (logic run) | Verified with a test double that returns raw run results. Not verified end to end. |
| Submission history, accepted-problem tracking, accuracy | Done (stats logic run; pages not run) | `/practice/submissions`, `/api/submissions`. |
| DSA roadmap: 11 modules, 14 topics, 14 lessons, 14 exercises, per-topic progress | Done (progress logic run; pages not run) | The seed refuses to run if a module lacks a lesson, exercise or problem. |
| Phase 4 acceptance: solve a seeded problem and get Accepted | **Shown over HTTP with a local runner, not with Docker** | See Phase 3 below: correct solutions to five seeded problems were accepted through the real web client, judge server and runner. The Docker step is unverified. |
| Phase 4 acceptance: each status producible by a known submission | Done over HTTP with a local runner | Accepted, Wrong Answer, Runtime Error, Compilation Error and Time Limit Exceeded were produced by real programs. Memory Limit Exceeded and Internal Error need Docker (memory) or a failing judge. |
| **Phase 5** | | |
| Assessments: timed, randomised within sections, section scores, skill breakdown, report, history | Done (logic run; UI not run) | One seeded assessment. Reuses the quiz engine. |
| Tab-switch count recorded, not punished | Done (not run) | Shown in the report as information. |
| Contests: schedule, register, countdown, timed submissions | Done (not run) | Two seeded contests. |
| Creating contests | **Partial** | Only through the seed. An admin screen belongs to Phase 7. |
| Scoring by solved count and penalty, server-side, leaderboards live and final | Done (logic run; routes not run) | Recomputed from stored submissions on every request. |
| Virtual (replay) and practice contests | Done (not run) | One virtual run per user per contest. Practice means the problems open to everyone after the end. |
| Editorial unlocked after the contest ends | Done (logic and mocked test) | Contest problems are also hidden from the public library until the end. |
| Discussion unlocked after the contest ends | **Not started** | Needs the Phase 6 community and moderation. Shipping unmoderated posts was avoided. |
| Submissions after the end time rejected | Done (logic run) | The window check uses the server clock at receipt. A submission received before the end still counts if judging finishes afterwards. |
| Concurrent submissions without duplicate scoring | Done at the logic level | Scoring is derived from submissions, so duplicates cannot score twice, and the result is identical for any arrival order (tested). A real concurrent database test was not written. |
| Phase 5 acceptance: seeded contest end to end | **Not verified** | Needs the judge running with Docker and a database. The pieces (judge protocol, verdicts, scoring) are tested separately. |

## Behaviour worth knowing

- **Schema changed.** `Problem`, `Submission`, `Quiz`, `QuizQuestion`, `Contest` and the status enum were redefined and new models added. There are still no committed migrations. On a development database created from an earlier schema run `npx prisma migrate reset`. The `Contest.slug` column is required, so an old database with contest rows would fail a migration.
- **Timed quizzes.** The deadline is stored on the server when the attempt starts. A submission up to 5 seconds late is accepted for network delay. Later than that the attempt is recorded as timed out with a zero score and its answers are discarded. Timed-out attempts count toward the retake limit. An unfinished attempt resumes rather than counting twice.
- **Attempt locking.** Starting and submitting attempts use a PostgreSQL advisory lock (`pg_advisory_xact_lock` through `$executeRaw`) so two simultaneous requests cannot exceed the retake limit. This is the least certain line in the code: it assumes `$executeRaw` accepts a `SELECT`. Test it first.
- **Contest run button.** Contest pages offer Submit only. The public `/api/problems/[slug]/run` route refuses problems that belong to an unfinished contest, so there is no Run there. Statements show the samples. The playground is available for experimenting.
- **Seeded contests.** *Starter Sprint* opens one hour before you first seed and runs seven days. *Warm-up Archive* ended eight days earlier. Dates are set on first creation and never moved by re-seeding. No participants or submissions are invented.
- **Rate limiting** is an in-memory fixed window, per user and per address on execution endpoints. It is per process, so it is not enough for several instances (Phase 8 moves it to Redis).
- **Editor.** Problem pages use a plain code text area. The Monaco editor is used in the playground.
- **Leaderboards** are computed on every request. That is correct and simple, and fine for hundreds of participants. Cache or snapshot before running very large contests.

## Phase 1 gaps that still exist

These are not part of Phases 2, 4 and 5 and were not touched: password reset, change password, account deletion, profile and settings pages, the Playwright test, the "sample student" in the seed, and real (not one-sentence) lesson content for the five Phase 1 starter courses. The DSA course added here has real lesson content.

## New dependencies

None. Everything uses packages already in `package.json` (`zod`, `react-markdown`, `@prisma/client`). Problem data is generated by a Python 3 script that is only needed if you want to regenerate `prisma/data/problems.json`.

## Regenerating problem data

```bash
python3 scripts/build_problem_data.py   # rewrites prisma/data/problems.json from the reference solutions
```

## Commands to verify Phases 2, 4 and 5

```bash
npm install
npx prisma generate
npx prisma validate
npx prisma migrate reset            # development databases only
INITIAL_ADMIN_EMAIL=you@example.com INITIAL_ADMIN_PASSWORD=change-me-1 npm run db:seed
npm run typecheck
npm test
npm run build
```

Then, by hand: take the JavaScript Basics quiz as a logged-in verified user, confirm the countdown, submit, and read the explanations. Search the reference library for `flexbox`. Open `/dsa` and `/contests`. Registering for *Starter Sprint* and submitting will return "code execution is not configured" until the judge is running (see Phase 3 below).

---

# Phase 3: sandboxed code execution

## What was and was not verified

Still no Docker, network or database in the build environment, so **no real container was ever started**. The isolation is therefore *specified and unit-tested, not proven*. Per the build prompt, the Docker security tests must pass before this phase counts as complete, and **they have not been run**.

Executed here:

- **Judge unit tests: 59 pass.** Container flags (every isolation option is asserted, so removing one fails the test), request validation and clamping, bearer-token check, 401/400/413/503 handling, concurrency limiter, log redaction (source, stdin and output can never be logged), and the whole container lifecycle against a **fake `docker` CLI**: create, start with the payload on stdin, inspect, and removal on success, timeout, crash, out-of-memory, create failure and a failed first `rm`. The sweeper for leftover containers is tested the same way.
- **Runner tests (in the 59): the real in-container runner executed on this machine.** JavaScript, Python and SQLite programs, compile versus runtime errors, wall-clock kill of infinite loops, output flood cap, multi-file projects, path-traversal rejection, SQL `ATTACH`/`PRAGMA` denial, and cleanup of the work directory. These found and fixed a real bug (the SQL runner could not run two statements on one line).
- **End to end over HTTP, without Docker:** the web app's real judge client, a real judge server, and the real runner. Correct solutions to five seeded problems (Python and JavaScript) returned Accepted on every public and hidden test; wrong answer, runtime error, compile error and time limit were produced by real programs; hidden test data never appeared in a result; the playground request shapes (multi-file JavaScript, Python with stdin, SQL) worked. This run caught another real bug: the judge's default input limit (512 KB) was smaller than the largest seeded test (2 MB), so the biggest binary-search test failed with an internal error. The limit is now 4 MB.
- 22 more web-app tests for the playground (ZIP writer, validated against Python's `zipfile`; preview document builder; file rules; request builder; status mapping; client address handling). Total web-app logic tests run locally: 116 pass.

Not executed: everything inside a real container (the Docker integration, security and cleanup suites, written but skipped without Docker), the Monaco editor, every Next.js route and page, the Prisma schema, mocked-Prisma and Zod tests.

## Status table

| Item | Status | Evidence / what is missing |
|---|---|---|
| 3.1 Separate judge service in its own container; web app never runs user code | Done in code, **Docker not run** | `judge/` (zero dependencies), `judge/Dockerfile`, `docker-compose.judge.yml`. The web app only has an HTTP client. With no `JUDGE_URL` it returns 503 rather than running anything itself. |
| 3.2 No network, CPU, memory, wall-clock, process and file-size limits | Specified and unit-tested; **not proven in Docker** | Flags asserted in `judge/test/docker.test.mjs`. Wall-clock and output limits also enforced by the runner (tested locally). |
| 3.2 Read-only root, wiped temp directory, non-root | Specified and unit-tested; **not proven** | `--read-only`, RAM-backed `--tmpfs /tmp`, `--user 65534`. |
| 3.2 Automatic cleanup including on failure | Done and tested with a fake docker; **not proven with real containers** | `finally` removal with one retry, startup and periodic sweeper, shutdown sweep. |
| 3.3 JavaScript (Node), Python, SQL (in-memory SQLite) | Done (run locally through the real runner) | See the support list below. |
| 3.3 Other languages | Not supported | Java, C, C++, Go, Rust, C#, PHP and TypeScript each need their own tested isolation profile. None was added. |
| 3.4 Monaco editor: highlighting, autocomplete, formatting | Done in code, **not run** | `@monaco-editor/react`. Format works for JS, HTML, CSS, JSON; Monaco has no Python or SQL formatter. |
| 3.4 Multi-file tabs, custom input, output console, error display | Done in code, not run | `/playground`. |
| 3.4 Save, load, download, share links | Done in code, not run | Projects in PostgreSQL (`PlaygroundProject`), ZIP download built in the browser, unguessable read-only share links that can be revoked. |
| 3.4 HTML/CSS/JS live preview in a sandboxed iframe, client side | Done in code; document builder tested | `sandbox="allow-scripts"` with no `allow-same-origin`, plus a CSP that blocks every network request. Not exercised in a browser. |
| 3.5 Rate limits per user and per IP | Done (logic tested) | See the note on `TRUST_PROXY`. |
| 3.5 Input size limits | Done | 64 KB source, 64 KB playground input; the judge enforces its own limits. |
| 3.5 Hidden test data never leaves the server; logs never contain it | Done (tested) | Result shaping, plus a logger that can only emit an allow-list of numeric and boolean fields. |
| 3.6 Integration tests per language | Written, **not run** | `judge/test/integration/languages.test.mjs`. |
| 3.6 Security tests: network, host filesystem, fork bomb, memory | Written, **not run** | `security.test.mjs`. Also covers non-root, read-only root, tmp wipe, file-size limit, output flood, secrets in the environment. |
| 3.6 Cleanup tests after success, timeout, crash | Written, **not run**; the same logic passes with a fake docker | `cleanup.test.mjs`. |
| Phase 3 acceptance: each language runs a sample program | Shown locally, **not in Docker** | |
| Phase 3 acceptance: all security tests pass | **Not met until you run them** | `npm run judge:test:integration`. A failure there blocks this phase. |
| Phase 3 acceptance: README documents Docker setup and limits | Done | Below. |

## Exact setup

Requirements: Docker (Docker Desktop on Windows or macOS, or Docker Engine on Linux) and Node 20 or newer.

```bash
# 1. Build the sandbox image the judge launches for every job (needs internet once, to install Python)
npm run judge:build-runner

# 2. Choose a secret (at least 16 characters) and put the same value in the web app's .env AND the judge's environment
#    .env:   JUDGE_URL="http://127.0.0.1:4000"   JUDGE_TOKEN="<your secret>"

# 3a. Run the judge directly on your machine (simplest, and the recommended way on Windows)
#     PowerShell:  $env:JUDGE_TOKEN="<your secret>"; npm run judge:start
#     bash:        JUDGE_TOKEN="<your secret>" npm run judge:start

# 3b. Or run the judge in a container
docker compose -f docker-compose.judge.yml up --build   # reads JUDGE_TOKEN from .env

# 4. Check it
curl http://127.0.0.1:4000/health        # {"ok":true,"docker":true,...}

# 5. Tests
npm run judge:test                       # no Docker needed: 59 tests
npm run judge:test:integration           # needs Docker and the runner image: language, security and cleanup suites
```

The judge refuses to start without `JUDGE_TOKEN`. `docker-compose.judge.yml` has not been run; on Linux set `DOCKER_GID` to the group that owns `/var/run/docker.sock`.

## Resource limits applied to every job

| Control | Setting | Where |
|---|---|---|
| Network | none (`--network none`) | `buildCreateArgs` |
| Root filesystem | read-only | `--read-only` |
| Writable space | `/tmp` only: RAM-backed, 16 MB, `noexec,nosuid,nodev`, destroyed with the container | `--tmpfs` |
| Memory | the problem's limit plus 64 MB for the runner itself; swap disabled | `--memory`, `--memory-swap` |
| CPU | 1 core | `--cpus 1` |
| Processes | 64 | `--pids-limit` |
| Capabilities | all dropped; no privilege escalation | `--cap-drop ALL`, `no-new-privileges` |
| User | 65534 (nobody), never root | `--user` |
| Largest file written | 8 MB; no core dumps; 64 open files | `--ulimit` |
| Wall-clock time | the problem's limit (playground 5 s), clamped to 10 s; outer kill after limit + 8 s | runner and judge |
| Output | 1 MB per stream; the program is killed when exceeded | runner |
| Request size | source 64 KB, stdin 4 MB, body 8 MB | judge |
| Concurrency | 4 containers at once, 32 queued, then 503 (the web app retries three times) | judge |
| Mounts and namespaces | none shared; the job travels on stdin, never in a command line | `buildCreateArgs` |

All of these can be tuned with environment variables (see `.env.example`), but ceilings are clamped by the judge, not trusted from the request.

## Known limitations and risks

- **The Docker socket is root-equivalent.** The judge needs it to start sandboxes. Run the judge on a dedicated machine, keep its port on a private network, and protect `JUDGE_TOKEN`. A restricted socket proxy is a worthwhile hardening step.
- **Containers share the host kernel.** A kernel escape would defeat all of this. For hostile public traffic, consider gVisor or Firecracker (Docker `--runtime=runsc`) later; the isolation profile is built so a runtime flag can be added.
- **One container per test case.** A submission with ten tests costs ten container starts (roughly 0.3 to 1 s each). Batching tests into one container is the obvious optimisation and was left out to keep each test fully isolated.
- **Memory is measured from the container's cgroup (v2)**, minus the runner's own baseline, so figures are approximate and read 0 on hosts without cgroup v2. Memory-limit detection also checks the container's OOM flag and Node and Python out-of-memory messages.
- **Time limits are wall-clock**, not CPU time, and include interpreter start-up.
- **Per-IP limits are only meaningful behind a proxy you control.** Without `TRUST_PROXY=true` all visitors share one address bucket.
- **Rate limiting and the judge queue are per process.**
- **Monaco loads from a CDN by default** (`cdn.jsdelivr.net`). For offline use or a strict CSP, self-host it with `loader.config({ paths: { vs: "/monaco/vs" } })` (Phase 8 will define the CSP).
- **SQL problems are not seeded.** The runner and protocol support SQL, but all seeded problems are Python and JavaScript. The playground supports SQL.
- **Install**: `@monaco-editor/react` is the one new dependency. It is required for the editor and has React 19 support in 4.7. Justification: building a code editor with highlighting, autocomplete and formatting from scratch is not realistic.

## Next phase

Run `npm install`, the Prisma steps and `npm run judge:test:integration`, fix whatever they report, and only then move on to Phase 6. If any security test fails, fix the isolation before anything else.
