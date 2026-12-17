# MSU-IIT PACE

**P**rogram **A**ssessment & **C**ontinuous **E**valuation. Web application for
mapping Course Learning Outcomes (CLOs) to Program Learning Outcomes (PLOs),
recording student CLO attainment, and reporting PLO attainment by course and
by student. Replaces the manually-maintained "Program Assessment and Evaluation (by
Courses and Students) CLO to PLO" workbook (kept for reference in
`docs/source-data/`).

Schema is generalized to support multiple programs, not just BSCS — see
[`docs/schema.md`](docs/schema.md) for the full data model and rationale.

## Repo layout

```
msuiit-cqi-api/   NestJS + Prisma + PostgreSQL API
msuiit-cqi-web/   Next.js + TypeScript + Tailwind frontend
docs/             schema design (ERD) and reference source data
docker-compose.yml   local PostgreSQL for development
```

## Features

- **Public by default**: anyone can view programs, courses, syllabi and reports.
  Editing needs a sign-in (Google `g.msuiit.edu.ph` account, or email + password).
  The sidebar is hidden while signed out.
- **Program setup** (Programs, then a program, then *Program Setup*): Program
  Learning Outcomes, Courses, Student Batches (cohorts), curriculum versions,
  mapping levels. Admins also manage Academic Terms and Users.
- **Course page** (one interface wherever it is opened from): course details,
  CLOs (lock for admins/program chairs, copy to another curriculum version),
  CLO-PLO mapping, and the syllabi list (copy, archive, restore, delete).
- **Syllabus**: learning plan, assessment blueprint, grading sheet, references,
  signatories (type-ahead from user names), PDF export.
  - Learning plan weeks are entered as a *number of weeks*; labels ("1",
    "2 - 5") are computed from the order, so dragging entries renumbers them.
    A red warning shows when the plan exceeds the course's number of weeks.
  - An assessment task belongs to one week. It can count toward any of that
    week's target CLOs. A task shared by several CLOs has one score; each CLO
    gets its own **points** (summing to the task's max score) and **weight**.
    It appears under every CLO it counts toward, and the grading sheet has
    overall plus per-CLO columns.
  - Task and rubric/evidence names are type-or-select (existing names suggested,
    new ones allowed).
- **CQI reporting**: upload scores per syllabus (read-only syllabi cannot
  upload), download a blank attainment template, course CQI report, program CQI
  report, and student CLO surveys (shareable link, open and response counts;
  unanswered surveys can be deleted).
- **Saved notices**: every successful save or add shows a short flash message.

## Roles and access

Roles are per program (`ADMIN`, `PROGRAM_CHAIR`, `FACULTY`, `STAFF`, `VIEWER`),
plus a global `isAdmin` flag. A global `AccessGuard`
(`msuiit-cqi-api/src/auth/access.ts`) protects every route; a route without an
explicit rule is admin-only. The decorators are `@Public`, `@SignedIn`,
`@AnyProgram` and `@Can(roles, ...refs)`.

| Who | Can do |
|---|---|
| Visitor (signed out) | View |
| Faculty | Edit syllabi, CLOs, mappings, upload scores, surveys (beta: also program-chair features) |
| Program chair | Everything in the program, including locking CLOs |
| Admin | Everything, plus Users and Academic Terms |

Beta behavior: a first Google sign-in auto-creates an account as program chair
in every program with a temporary password, which the person can change on their
profile (`GOOGLE_AUTO_CREATE=false` turns this off). Admins can switch the
"acting as" role from the sidebar to preview what another role sees (UI only;
the API always enforces the real role). Admins manage users and per-program
roles under *Users*.

## Local development

### 1. Start PostgreSQL

```bash
docker compose up -d
```

### 2. API (`msuiit-cqi-api`)

```bash
cd msuiit-cqi-api
cp .env.example .env
npm install
npx prisma migrate dev                     # creates tables and the reporting views
npm run start:dev                          # http://localhost:3001
```

To load the original workbook's data as a starting dataset:

```bash
npm run seed:xlsx
```

### 3. Web (`msuiit-cqi-web`)

```bash
cd msuiit-cqi-web
cp .env.example .env.local
npm install
npm run dev                                # http://localhost:3000
```

## Data model summary

- **Catalog**: `programs`, `courses`, `mapping_levels` (I/P/D), `academic_terms`
- **Program structure**: `curriculum_courses`, `plos`, `performance_indicators`, `clos`, `clo_plo_mappings`
- **People**: `cohorts`, `students`, `course_offerings`, `enrollments`
- **Facts**: `clo_attainments` (raw scores)
- **Evaluation**: `pi_evaluations` (narrative per PI per cohort)
- **Syllabus**: `learning_plan_entries`, `offering_clos`, `offering_clo_plos`, `assessment_tasks`, `assessment_task_clos`
- **CQI**: `course_cqi_reports`, `cqi_actions`, `program_cqi_reports`, `program_cqi_outcomes`, `course_surveys`, `survey_responses`
- **Auth**: `users`, `user_program_roles`
- **Derived**: SQL views for PLO attainment by course / by student, computed from the
  raw facts and mapping weights rather than stored, to avoid update anomalies.

See [`docs/schema.md`](docs/schema.md) for full column definitions and an ER diagram.

## Deployment

API + Postgres on **Railway**, web app on **Cloudflare Workers** (via
[OpenNext](https://opennext.js.org/cloudflare)). Deploy the API first so you
have its public URL for the web app's build-time env var.

### API + Postgres on Railway

1. Create a Postgres database service on Railway (or use Railway's managed
   Postgres plugin) — copy its connection string.
2. Create a service from this repo, **set its Root Directory to
   `msuiit-cqi-api`** in the service settings so Railway finds
   `Dockerfile`/`railway.json` there. Railway auto-detects the Dockerfile
   build via `railway.json`.
3. Set environment variables on the service:
   - `DATABASE_URL` — the Postgres connection string from step 1
   - `JWT_SECRET` — a real random secret (not the dev placeholder)
   - `WEB_ORIGIN` — the Cloudflare Workers URL from the next section
     (comma-separate multiple origins if needed, e.g. a custom domain plus
     the `*.workers.dev` URL)
   - `GOOGLE_CLIENT_ID` — OAuth client ID from Google Cloud Console;
     `GOOGLE_ALLOWED_DOMAIN` (default `g.msuiit.edu.ph`) and
     `GOOGLE_AUTO_CREATE` (default `true`) control who may sign in
   - `PORT` — Railway sets this automatically; the app already reads it
   - `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (12+ characters) —
     the first admin account, created at startup when there is no admin. Remove
     both after signing in and changing the password. `JWT_SECRET` is required:
     the API will not start without it.
4. Deploy. The container's `CMD` runs `prisma migrate deploy` (which also
   creates the reporting views, see `prisma/migrations/*_add_reporting_views`)
   before starting the server, so migrations apply automatically on every
   deploy — no manual DB step needed.
5. Optionally run `npm run seed:xlsx` once via Railway's shell/CLI to load
   the original workbook's data as a starting dataset.

Pushing to GitHub does **not** redeploy the web app; run `npm run cf:deploy`
after the API is live.

### Web app on Cloudflare Workers

```bash
cd msuiit-cqi-web
npm run cf:build     # builds with OpenNext and bundles the Worker
npm run cf:preview   # optional: run the built Worker locally first
npm run cf:deploy    # builds and deploys via wrangler
```

Before deploying, set `NEXT_PUBLIC_API_URL` to the Railway API's public URL —
either in `.env.local`/`.env.production.local` at build time, or as a
Cloudflare Workers environment variable/secret (`wrangler secret put` or via
the dashboard) if you prefer not to bake it into the build. It must point to
the Railway URL, not `localhost`, for the deployed app to reach the API.

After the first deploy, take the Workers URL Cloudflare gives you
(`https://msuiit-cqi-web.<subdomain>.workers.dev` or your custom domain) and
set it as `WEB_ORIGIN` on the Railway API service so CORS allows requests
from it. Also add that URL as an authorized JavaScript origin on the Google
OAuth client.

## Tests and checks

```bash
cd msuiit-cqi-api && npx tsc --noEmit && npm test
cd msuiit-cqi-web && npx tsc --noEmit && npx eslint src
```
