# CFRSI Admin

The **staff console** for CFRSI Learn. It is a separate Next.js app from the learner app (`CFRSI-Learn`) and shares its PostgreSQL database.

| | CFRSI Learn (learners) | CFRSI Admin (this app) |
|---|---|---|
| Users | Learners (register and sign in) | Staff only: `ADMIN`, `SUPER_ADMIN`, `MODERATOR`, `CONTENT_MANAGER`, `INSTRUCTOR` |
| Port | 3000 | 3001 |
| Owns the database schema | **Yes** (`prisma db push`, `db:seed`) | No (it only reads the schema) |

Learner accounts (`STUDENT`) **cannot sign in here**, and staff accounts are not needed in the learner app.

## What is in this app

* `/admin`: overview and analytics, **users** (roles, suspend), **content** editor, **moderation** queue, **document approvals**, **certificates**, **audit log**, **settings**
* `/instructor`: enrollment **approvals**, **materials** upload, **course content**, `/projects/review` project reviews
* `/notifications`: staff notifications
* `/login`: staff sign-in

What each role may open is defined in `src/lib/permissions.ts`. The edge middleware only keeps non-staff out; **every page and API route re-checks the role and permission against the database**.

## Run it

1. Set up the learner app first (it creates the tables and the first admin account): `npx prisma db push` and `npm run db:seed` in `CFRSI-Learn`.
2. In this folder:
   ```bash
   npm install
   cp .env.example .env        # Windows: copy .env.example .env, then fill it in
   npx prisma generate
   npm run dev                  # http://localhost:3001
   ```
3. Sign in with the admin account from the learner app's seed (`INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD`).

### Settings that must match the learner app

| Setting | Rule |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | The **same** database. |
| `AUTH_SECRET` | Use a **different** value, so a session from one app can never work in the other. |
| `STORAGE_LOCAL_DIR` or Supabase bucket | The **same** place. Instructors upload materials here and learners read them in the learner app. Use an absolute path for local disk. |
| `LEARN_URL` | The learner app's address (default `http://localhost:3000`). |

Both apps run on `localhost` in development. This app uses its own cookie names (`cfrsi-admin.*`), so signing in to one app does not sign you out of the other.

## Keep the schema in sync

`prisma/schema.prisma` here is a copy of the learner app's. When the learner app's schema changes, copy the file across and run `npx prisma generate`. Do **not** run `db push` from this app.

## Verify

```bash
npx tsc --noEmit
npm test
npm run build
```

## What has and has not been checked

This app was produced by splitting the learner project. In the build environment (no network, no `node_modules`) only static checks could be done: every import resolves, every internal link points at a route that exists, and the permission and rules tests that do not need `zod` ran. `tsc`, the full test suite, the production build and a browser walkthrough have **not** been run, so run the commands above before relying on it.
