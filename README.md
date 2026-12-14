# CampusPulse — Campus Event & Club Management System

[![Backend CI](https://github.com/Prayush-Shrestha/CampusPulse/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/Prayush-Shrestha/CampusPulse/actions/workflows/backend-ci.yml)

CampusPulse is a full-stack campus event and club management system for three
audiences:

- **Students** discover events and clubs, register (with automatic waitlisting),
  track attendance, manage memberships and update their profile.
- **Club leaders** manage their own clubs, create and submit events, review
  registrations, mark attendance and manage membership requests.
- **Administrators** approve events and clubs, manage users, monitor analytics
  and export CSV reports.

All screens use live PostgreSQL data through the REST API. There is no mock
data in any completed workflow.

## Live Demo & Walkthrough

| Deliverable | Status / Link |
|---|---|
| **Live Demo** | **Pending deployment** — Render + Vercel configuration is ready in [`render.yaml`](./render.yaml) and [`frontend/next.config.ts`](./frontend/next.config.ts); awaiting hosting account connection |
| **Walkthrough Video (60–120s)** | **Pending recording** — end-to-end workflow verified locally; awaiting hosted demo and screen-recording environment |
| **Backend CI** | [GitHub Actions — Backend CI](https://github.com/Prayush-Shrestha/CampusPulse/actions/workflows/backend-ci.yml) |

### Try the Three Demo Roles

Use these seeded demo accounts (fictional data scoped to the demo database):

| Role | Email | Password | Landing page |
|---|---|---|---|
| **Club Leader** (`CLUB_ADMIN`) | `clubadmin@campuspulse.local` | `ClubAdmin@123` | `/leader` |
| **Administrator** (`ADMIN`) | `admin@campuspulse.local` | `Admin@12345` | `/admin` |
| **Student** (`STUDENT`) | `student@campuspulse.local` | `Student@12345` | `/` |
| **Super Admin** (`SUPER_ADMIN`) | `superadmin@campuspulse.local` | `SuperAdmin@123` | `/admin` |

**Core 5-step end-to-end walkthrough (60–120s):**

1. **Club Leader** (`clubadmin@campuspulse.local`) — open `/leader/events`, create an event and click **Submit** for admin review.
2. **Administrator** (`admin@campuspulse.local`) — open `/admin/events`, locate the submitted event and click **Approve** (`PUBLISHED`).
3. **Student** (`student@campuspulse.local`) — open `/events`, select the newly published event and click **Register** (`CONFIRMED`).
4. **Club Leader** (`clubadmin@campuspulse.local`) — return to `/leader/events`, open the event's attendance view and mark Maya Gurung as **Present**.
5. **Student** (`student@campuspulse.local`) — open `/attendance` to confirm the **Present** record appears in the student's attendance history.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, plain CSS, Lucide icons |
| Backend | Node.js 22, Express 5, TypeScript, Zod, Vitest, Supertest |
| Database | PostgreSQL 17 (portable local instance on port 5434) |
| ORM | Prisma 7 with the `pg` driver adapter |
| Auth | JWT access/refresh tokens in httpOnly cookies, bcrypt password hashing |
| Uploads | Cloudinary when configured, otherwise local disk fallback |
| Email | Optional SMTP configuration (in-app notifications work without it) |

## Repository layout

```text
campuspulse/
├── frontend/          Next.js application (student, leader, admin)
├── backend/           Express REST API, Prisma schema, seed and tests
├── scripts/           Local PostgreSQL lifecycle helper
├── .local/            Portable PostgreSQL install/data and DB backups (ignored)
└── README.md
```

## Implemented features

### Authentication and accounts

- Sign in for every role (`STUDENT`, `CLUB_ADMIN`, `ADMIN`, `SUPER_ADMIN`).
- Student self-registration; public registration always creates a `STUDENT`.
- Short-lived access JWT plus rotating refresh token in `httpOnly` cookies.
- Refresh-token rotation and revocation, server-side logout, `/auth/me`.
- Profile editing (name, phone, department, year, bio), avatar upload and
  password change with current-password verification.
- Role-aware redirects after login: students to `/`, club leaders to `/leader`,
  administrators to `/admin`.
- Rate limiting on login, registration and password changes.
- Middleware and role guards protect `/admin` and `/leader` in both the UI and
  the API. Frontend route guards are backed by server-side authorization.

### Student workspace

- `/` dashboard with upcoming events, registrations, clubs and attendance stats.
- `/events` searchable/filterable event catalogue and event detail pages.
- Event registration and cancellation with transactional capacity checks.
- Automatic waitlist promotion when a confirmed student cancels.
- `/registrations` upcoming/past registrations with status badges.
- `/clubs` club directory, membership requests and cancellation.
- `/attendance` personal attendance history with present/late/absent status.
- `/announcements` campus, club and event announcements.
- `/settings` profile, avatar upload and password change.
- `/reports` redirects students to their dashboard (reports are admin-only).

### Club leader workspace

- `/leader` dashboard for clubs the signed-in leader owns.
- `/leader/events` list, create, edit, submit, cancel and delete events.
- `/leader/events/[id]` event detail with registration and attendance tabs.
- Event approval workflow: save as draft, submit to administrators, edit a
  rejected event and resubmit.
- Registration status updates (confirm, reject, cancel) and attendance marking
  (`PRESENT`, `LATE`, `ABSENT`, `EXCUSED`).
- `/leader/memberships` approve, reject or remove membership requests.
- `/leader/club` edit owned club profile and logo.
- `/leader/statistics` club-level event, registration and attendance metrics.
- Ownership is enforced in the API: leaders can only manage clubs where
  `Club.adminId` is their user ID and events created by them or owned by their
  club. They cannot view or modify another club's data.

### Administrator console

- `/admin` dashboard with live statistics, trends, pending approvals and recent
  audit activity.
- `/admin/users` search, filters, profiles, status changes and role changes
  (super admin only).
- `/admin/events` catalogue, review, edit, approve, reject with a reason,
  lifecycle status changes and deletion.
- `/admin/clubs` directory, approve/reject with reasons, status changes and
  deletion.
- `/admin/analytics` monthly event/user/registration trends, attendance mix,
  popular events and active clubs (3–36 month range).
- `/admin/reports` event, user, club, attendance and registration reports with
  filters, pagination and full CSV export.
- `/admin` and `/admin/*` are inaccessible to students and club leaders; the API
  returns `403` independently of the UI.

### Notifications and uploads

- In-app notification model with unread count, list, mark-read, mark-all-read
  and delete.
- Notifications are created as best-effort side effects of event submission,
  approval/rejection, registration and membership actions, so a notification
  failure never hides a successful primary action.
- Image upload accepts JPEG, PNG, WEBP or GIF up to 5 MB.
- When all Cloudinary variables are set, images are stored in Cloudinary.
  Otherwise they are written to `backend/uploads` and served by the API at an
  absolute URL. Local uploads are intentionally git-ignored.

### Approval and capacity rules

- New leader events start as `DRAFT` without `submittedAt`.
- Submitting sets `submittedAt`; the admin approval queue is exactly
  `status = DRAFT AND submittedAt IS NOT NULL`.
- Administrators approve to `PUBLISHED` or reject to `REJECTED` with a reason.
- Registrations are transactional: confirmed while capacity remains, otherwise
  `WAITLISTED`. Cancelling a confirmed registration promotes the earliest
  waitlisted student.
- Capacity, duplicate-registration and deadline rules are enforced by the API
  and database constraints, not only by the UI.

## Prerequisites

- Node.js **22.12+** and npm 10+
- PostgreSQL 17 — the repository includes a portable instance under `.local/`
  (Windows). Any local PostgreSQL 17 server works if `DATABASE_URL` matches.
- Two different JWT secrets of at least 32 characters.

## Local setup

### 1. Install dependencies

```powershell
cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure environment files

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env` and replace both placeholders:

```dotenv
JWT_ACCESS_SECRET=<random value of 32+ characters>
JWT_REFRESH_SECRET=<different random value of 32+ characters>
```

Generate strong values with Node.js:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Run the command twice and use one value for each secret. The API refuses to
start if the secrets are still placeholders, are shorter than 32 characters or
are identical.

The frontend works without an environment file (it defaults to
`http://localhost:5000/api/v1`). To override the API URL:

```powershell
cd frontend
Copy-Item .env.example .env.local
```

`backend/.env`, `frontend/.env.local` and all other `.env*` files except
`.env.example` are git-ignored. Never commit real secrets.

### 3. Start PostgreSQL

From `backend/`:

```powershell
npm run db:start
npm run db:status
npm run db:check
```

The portable server listens on **localhost:5434** with user `campuspulse`,
password `campuspulse`, and databases `campuspulse` (development) and
`campuspulse_test` (tests). Use `npm run db:stop` and `npm run db:restart` when
needed.

### 4. Apply migrations and seed demo data

```powershell
cd backend
npm run db:deploy
npm run db:seed
```

The seed is idempotent. It creates 24 users, 6 clubs, 46 memberships, 11 events,
115 registrations, 31 attendance records, 9 announcements, audit entries and
campus settings. Re-running it refreshes the demo data without wiping the
database.

To apply migrations to the test database:

```powershell
$env:DATABASE_URL='postgresql://campuspulse:campuspulse@localhost:5434/campuspulse_test?schema=public'
npx prisma migrate deploy
```

### 5. Start both applications

Terminal 1:

```powershell
cd backend
npm run dev
```

Terminal 2:

```powershell
cd frontend
npm run dev
```

Open **http://localhost:3000**. The API runs at **http://localhost:5000**;
`GET http://localhost:5000/health` verifies it.

## Demo accounts

| Role | Email | Password | Landing page |
|---|---|---|---|
| `SUPER_ADMIN` | `superadmin@campuspulse.local` | `SuperAdmin@123` | `/admin` |
| `ADMIN` | `admin@campuspulse.local` | `Admin@12345` | `/admin` |
| `CLUB_ADMIN` | `clubadmin@campuspulse.local` | `ClubAdmin@123` | `/leader` |
| `STUDENT` | `student@campuspulse.local` | `Student@12345` | `/` |

Club leaders can also use the student workspace. Administrators cannot use the
student or leader workspaces. These credentials are for local development only.

## Suggested local demo script

1. **Student discovery** — sign in as the student. Open **Events**, search or
   filter the catalogue, open **Design Thinking Workshop** and register. Check
   **Registrations** and **Clubs**, then request membership in a club. Open
   **Announcements** and **Attendance**.
2. **Profile and upload** — in **Settings**, update the profile, upload a small
   JPEG/PNG/WEBP/GIF avatar and change the password (use the current password).
3. **Club leader workflow** — sign in as the club leader. From **Leader →
   Events**, create an event, save it as a draft and submit it for approval.
   Show the event detail pages, registration list and attendance marking. Review
   membership requests under **Memberships** and edit the club under **Club**.
4. **Administrator approval** — sign in as an administrator. On **Dashboard**,
   approve the submitted event (or the seeded *AI Research Seminar*).
   Demonstrate rejecting an event with a reason, then approve a club, change a
   user status and export a CSV from **Reports**.
5. **Published event** — return to the student, find the newly published event,
   register, and show the leader confirming the registration and marking
   attendance. The student's **Attendance** page then reflects the record.
6. **Notifications** — use the bell in the workspace header to show unread
   counts, mark notifications read and delete one.
7. **Waitlist (optional)** — create an event with capacity `1`, register one
   student, then create a second student account from `/register`. The second
   registration shows `WAITLISTED`; cancel the first registration and the
   waitlisted student is promoted automatically.

If seeded dates have passed, re-run `npm run db:seed` to refresh relative event
dates before the demo.

## Testing and verification

### Backend

```powershell
cd backend
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

The Vitest suite uses the separate `campuspulse_test` database. Tests run
sequentially (`fileParallelism: false`) because they share that database.
Temporary records are removed in `afterAll`; seeded records are left untouched.
Verified on this workspace: **3 test files, 43 tests passing**, typecheck and
build passing, and **0 production dependency vulnerabilities**.

### Frontend

```powershell
cd frontend
npx tsc --noEmit
npm run lint
npm run build
npm audit --omit=dev
```

Verified on this workspace: typecheck, lint with no warnings, production build
with **24 routes**, and **0 production dependency vulnerabilities**.

### Phase 8 smoke checks

Read-only checks covered all role logins, student/leader/admin endpoints,
authorization denials and frontend route rendering (77/77 checks). Mutation
checks covered registration, event creation/submission/approval, capacity and
waitlist promotion, attendance, cancellation, notifications, uploads and cleanup
(44/44 checks). Temporary users, events and uploads were removed afterwards.

## API overview

Base URL: `http://localhost:5000/api/v1`

| Area | Prefix | Access |
|---|---|---|
| Authentication | `/auth` | Public login/register/refresh; authenticated `/me`, profile and password |
| Student | `/student` | `STUDENT` and `CLUB_ADMIN` |
| Club leader | `/leader` | `CLUB_ADMIN` with per-club ownership checks |
| Administrator | `/admin` | `ADMIN` and `SUPER_ADMIN` |
| Notifications | `/notifications` | Any authenticated user, scoped to that user |
| Uploads | `/uploads` | Any authenticated user |

Health and identity endpoints are available at `/`, `/health` and
`/api/v1`. Successful responses use `{ success, message, data }` and paginated
responses add `meta`. Errors use `{ success: false, message, errors }` with
`400` validation, `401` authentication, `403` authorization, `404` not found,
`409` conflict and `500` unexpected failure.

## Environment variables

Backend (`backend/.env`):

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | No | `development`, `test` or `production` |
| `PORT` | No | API port, default `5000` |
| `FRONTEND_URL` | No | Allowed CORS origin(s), comma-separated |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `TEST_DATABASE_URL` | No | Test database used when `NODE_ENV=test` |
| `JWT_ACCESS_SECRET` | Yes | Access-token secret, 32+ characters |
| `JWT_REFRESH_SECRET` | Yes | Different refresh-token secret, 32+ characters |
| `ACCESS_TOKEN_TTL` | No | Access-token lifetime, default `15m` |
| `REFRESH_TOKEN_TTL` | No | Refresh-token lifetime, default `7d` |
| `COOKIE_SAME_SITE` | No | Cookie `SameSite` policy (`lax`, `strict`, `none`), default `lax` |
| `BCRYPT_SALT_ROUNDS` | No | bcrypt cost, default `12` |
| `CLOUDINARY_*` | No | Cloudinary cloud name, API key and secret |
| `SMTP_*` | No | Optional email delivery settings |
| `UPLOAD_DIR` | No | Local upload directory, default `uploads` |
| `MAX_FILE_SIZE_MB` | No | Upload limit, default `5` |

Frontend (`frontend/.env.local`):

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | No | API base URL (`http://localhost:5000/api/v1` locally, or `/api/v1` when using Next.js rewrites) |
| `BACKEND_URL` | No | Server-side origin for Next.js `/api/v1/*` and `/uploads/*` rewrites in hosted deployments |

## Hosted demo deployment (Render + Vercel)

1. **Backend + isolated demo PostgreSQL (Render)**:
   - Create a Blueprint from [`render.yaml`](./render.yaml) (provisions a free `campuspulse-demo-db` PostgreSQL database and `campuspulse-demo-api` Node web service with auto-generated JWT secrets).
   - The `preDeployCommand` (`npm run db:demo:refresh`) runs `prisma migrate deploy && prisma db seed` on every deploy, keeping upcoming demo dates fresh without wiping the database.
   - Set `FRONTEND_URL` in Render's environment settings to your deployed Vercel URL (for example, `https://campuspulse-demo.vercel.app`).
2. **Frontend (Vercel)**:
   - Import the repository with **Root Directory** set to `frontend`.
   - Set `NEXT_PUBLIC_API_BASE_URL=/api/v1` and `BACKEND_URL=https://<your-render-service>.onrender.com`.
   - Using the built-in Next.js rewrite keeps API requests same-origin so `httpOnly` `SameSite=Lax` cookies and Next.js route middleware work reliably in fresh browser sessions.
3. **Refreshing demo dates**:
   - Re-run `npm run db:demo:refresh` (or `npm run db:seed`) from `backend/` at any time. The seed script is idempotent and shifts all upcoming event dates relative to the current date.

## Security notes

- Passwords are hashed with bcrypt; secrets and tokens are never returned by
  user APIs.
- Access and refresh tokens use `httpOnly` cookies. Refresh tokens are stored as
  hashes, rotated on every refresh and revoked on logout.
- Helmet security headers, an explicit CORS allowlist with credentials, request
  size limits and rate limiting are enabled.
- Every protected route validates the JWT and the current account status;
  administrator and leader routes also enforce roles and ownership on the
  server.
- Zod validates request bodies, query strings and route parameters.
- Uploads validate MIME type and size before storage.
- Mutating administrative actions are recorded in `audit_logs`.
- `.env` files, local uploads, generated Prisma client and `.local/` are
  git-ignored. Only placeholder values belong in `.env.example`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `ECONNREFUSED` on port 5434 | Run `npm run db:start` from `backend/` |
| API exits with “Invalid environment configuration” | Replace JWT placeholders with two different 32+ character secrets |
| Login succeeds but session immediately expires | `FRONTEND_URL` must match the browser origin; use `localhost` consistently, not `127.0.0.1` |
| CORS or cookie errors | Keep `credentials: 'include'` (already in the API client) and use the configured frontend origin |
| Uploaded image does not load | Local uploads are served by the API on port 5000; check the URL and that the file exists in `backend/uploads` |
| Ports already in use | Stop the process on 3000/5000/5434 or change `PORT`/`NEXT_PUBLIC_API_BASE_URL` consistently |
| Test database missing migrations | Apply migrations with `DATABASE_URL` set to `campuspulse_test` as shown above |

## Project status

| Phase | Status |
|---|---|
| 1–4 — scaffold, database model, seed and auth foundation | Complete |
| 5 — JWT authentication and RBAC | Complete |
| 6 — administrator console | Complete |
| 7 — student, club-leader, notification and upload workflows | Complete |
| 8 — local testing, security review, optimization, documentation and demo prep | Complete |
| 9 — GitHub Actions CI & deployment configuration (`render.yaml`, proxy rewrites) | Complete |
| 10 — hosted demo deployment & walkthrough video recording | Pending hosting & recording access |
