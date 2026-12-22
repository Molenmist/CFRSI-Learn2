# Debugging notes: CFRSI Learn (work in progress)

This is a snapshot taken mid-build, handed over so you can start debugging locally. **The automated tests were
deliberately NOT run on this snapshot** (build first, test after). Expect some failures; see "Known unfinished" below.

## 1. First-time setup
```bash
npm install
cp .env.example .env        # then fill in DATABASE_URL, AUTH_SECRET, PORTAL_SSO_SECRET, JUDGE_TOKEN ...
npx prisma generate         # REQUIRED: the type-check in the build sandbox could not do this
npx prisma db push          # adds NEW tables: PortalLink, SsoReplay, ContentProgress (nothing existing is changed)
npm run db:seed
```
Run with the admission gate off while you debug the lessons (development only; ignored in production):
```bash
LEARN_REQUIRE_ADMISSION=0 ALLOW_LOCAL_REGISTRATION=1 npm run dev
```

## 2. Commands
```bash
npx tsc --noEmit            # after `prisma generate` this should be far cleaner than in the sandbox (261 errors there were Prisma-client noise)
npm test                    # vitest: tests/engine, tests/lessons, tests/portal, plus the project's earlier tests
npm run lint && npm run build
python -m unittest discover -s tests -v    # in the portal project (cfrsi_portal)
```

## 3. What was verified before this snapshot (tests passed at the time)
* Algorithm engine (sorting, searching, linear structures, trees, heap, graphs), Big-O engine, lesson registry, progress rules,
  portal token / gate / service logic, portal (Flask) access flow.
* The **simulation engine** (`src/engine/simulation/`) has a 75-test file, `tests/engine/simulation.test.ts`, written and passing in the
  last run, BEFORE the System Design lessons and UI were added on top.

## 4. NOT verified (most likely places to find bugs)
1. `src/lib/portal/prisma-store.ts`, `src/lib/learning/progress-store.ts`, `src/app/api/progress/builtin/route.ts`: Prisma code never executed
   (no engine in the sandbox). Also the three new models in `prisma/schema.prisma` were never machine-validated.
2. The browser flow portal -> `POST /sso` -> Auth.js `signIn("portal")` -> `/gate`. Needs Postgres and both apps running.
3. All React UI interactions (playback, keyboard shortcuts, progress panel, simulation lab): only server-rendered output was checked.
4. System Design lesson data (`src/content/system-design/`, 37 lessons): every lesson's simulation preset must be accepted by its
   simulation's parameter rules. A bad preset shows as an error message inside the lab. Known fix already applied: key names are at most 6 characters.
5. `src/engine/execution/arrays.ts` (array operations, strings, two pointers, sliding window, greedy coins): now **registered as five lessons** (`array-operations`, `strings`, `two-pointers`, `sliding-window`, `greedy-coins`; kind `"array"`, groups "Arrays & strings" and "Techniques") and wired into the lab, the test-case table and the checker. `tests/engine/arrays.test.ts` compares each engine against independent reference implementations on random inputs. The lab/test-table UI changes were not rendered in a browser.
   **not yet registered as lessons**, has no stage wiring and no tests.
6. Dark mode, lint and the production build have not been run.

## 5. Known unfinished (see the hand-over message for the full list)
Tests for the 37 System Design lessons, recursion/DP/hashing/bits/backtracking/trie/Prim/graph-representation engines,
dark mode, lesson quizzes, AVL delete, README feature list, final test pass.

## 6. Last verification run (array lessons update)
The build sandbox had no `node_modules` and no network, so `vitest`, `tsc`, lint and the build could NOT be run. Instead `tests/engine/*.test.ts` and `tests/lessons/lessons.test.ts` were executed with a small stand-in runner (Node type-stripping plus a minimal `vitest` shim): 334 existing + 34 new array tests = all passing there. `tests/lessons/progress.test.ts` needs `zod` and was not run. Treat this as a smoke check; re-run `npm test` and `npx tsc --noEmit` for the real result.

## 7. Split into a learner app and an admin app (user login update)
* **Learner app (this project):** admin and instructor screens and APIs were removed (`src/app/admin`, `src/app/instructor`, `src/app/api/admin`, enrollment decisions, project and document review, content editors). Ordinary user accounts are now the default: `/register` and `/login` work for everyone, the portal gate is opt-in (`LEARN_REQUIRE_ADMISSION=1`). `tests/portal/*` were updated for the new defaults; `tests/admin-authz.test.ts` moved to the admin app.
* **Admin app (`CFRSI-Admin`):** a separate Next.js project built from the same code. Staff-only login (learners cannot sign in), its own cookie names, port 3001, same database.
* Verified only statically here (no `node_modules`/network): all imports resolve, internal links point at existing routes, and the portal, engine and lesson tests ran in a stand-in runner. `tsc`, real `vitest`, the production build and a browser walkthrough still need to be run locally.
