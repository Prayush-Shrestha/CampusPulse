# CampusPulse Backend

Express 5 + TypeScript REST API for CampusPulse, backed by PostgreSQL, Prisma 7
and JWT authentication. See the [root README](../README.md) for the full
project overview, setup and demo script.

## Status

Phase 8 is complete for local development. The API implements:

- Authentication for all four roles, student self-registration, profile updates,
  avatar uploads, password changes and rotating refresh tokens.
- Student event discovery, registration/cancellation, waitlist promotion, club
  membership requests, announcements, attendance and dashboard data.
- Club-leader dashboards, owned-club management, event draft/submit/edit/cancel/
  delete workflows, registrations, attendance, memberships and statistics.
- Administrator dashboard, users, events, clubs, approvals, analytics, reports,
  CSV export and audit logging.
- In-app notifications and Cloudinary/local image uploads.

The project is not deployed.

## Requirements

- Node.js 22.12+
- npm 10+
- PostgreSQL 17

## Setup

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run db:start
npm run db:check
npm run db:deploy
npm run db:seed
npm run dev
```

Replace both JWT placeholders in `.env` with different random values of at least
32 characters. The API refuses to start with placeholder or identical secrets.
Generate values with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The API runs at `http://localhost:5000`; `GET /health` verifies it.

## Local PostgreSQL

The repository uses a portable PostgreSQL 17.12 instance in the ignored
`.local/` directory, listening on **port 5434**.

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5434` |
| User | `campuspulse` |
| Password | `campuspulse` |
| Development database | `campuspulse` |
| Test database | `campuspulse_test` |

Lifecycle commands (from `backend/`):

```powershell
npm run db:start
npm run db:status
npm run db:stop
npm run db:restart
```

If `.local/` does not exist, install PostgreSQL 17 separately and point
`DATABASE_URL` at it, or recreate the portable cluster described in the root
README.

## Database commands

```powershell
npm run db:migrate     # create/apply a development migration
npm run db:deploy      # apply existing migrations
npm run db:seed        # idempotent demo data
npm run db:studio      # Prisma Studio
npm run db:check       # real Prisma connection check
```

Migrations:

- `20261130010347_init` — initial data model.
- `20261201043821_admin_approvals` — rejected states and rejection reasons.
- `20261201055432_notifications` — in-app notifications.
- `20261201061954_event_submission` — event `submittedAt` approval tracking.
- `20261202062708_add_event_submission_index` — approval-queue index.

Apply migrations to the test database before testing:

```powershell
$env:DATABASE_URL='postgresql://campuspulse:campuspulse@localhost:5434/campuspulse_test?schema=public'
npx prisma migrate deploy
```

## Seed data

`npm run db:seed` is idempotent and creates 24 users, 6 clubs, 46 memberships,
11 events, 115 registrations, 31 attendance records, 9 announcements, audit
entries and campus settings. Demo accounts:

| Role | Email | Password |
|---|---|---|
| `SUPER_ADMIN` | `superadmin@campuspulse.local` | `SuperAdmin@123` |
| `ADMIN` | `admin@campuspulse.local` | `Admin@12345` |
| `CLUB_ADMIN` | `clubadmin@campuspulse.local` | `ClubAdmin@123` |
| `STUDENT` | `student@campuspulse.local` | `Student@12345` |

These credentials are for local development only. The seed refuses to run when
`NODE_ENV=production` unless `ALLOW_DEMO_SEED=true`.

## Data model

| Table | Purpose |
|---|---|
| `users` | Students, club admins, admins and the super admin |
| `refresh_tokens` | Hashed, rotating refresh-token records |
| `clubs` | Clubs and approval status |
| `club_memberships` | Membership requests and leadership roles |
| `events` | Events, schedules, capacity and approval state |
| `event_registrations` | Registrations and waitlist state |
| `attendance` | Per-event attendance records |
| `announcements` | Campus, club and event announcements |
| `notifications` | Per-user in-app notifications |
| `audit_logs` | Administrative action history |
| `system_settings` | Key/value campus configuration |

Key rules:

- Unique email/student ID, club name/slug and event slug.
- One membership per user per club, one registration per user per event and one
  attendance record per user per event.
- Database check constraints cover year level, event chronology, capacity,
  registration deadlines, announcement publication/expiry and check-in times.
- `Event.submittedAt` distinguishes a leader-submitted draft from an unsubmitted
  draft. The admin approval queue is `status = DRAFT AND submittedAt IS NOT NULL`.
- `Club.adminId` and event creator/owning-club checks enforce leader ownership.

## Authentication

Successful login sets two `httpOnly` cookies:

| Cookie | Purpose |
|---|---|
| `campuspulse_access` | 15-minute JWT access token (`ACCESS_TOKEN_TTL`) |
| `campuspulse_refresh` | 7-day rotating refresh token (`REFRESH_TOKEN_TTL`) |

Refresh tokens are stored hashed, rotated on every refresh and revoked on
logout. The API also accepts `Authorization: Bearer <access-token>` for testing.
Every protected request revalidates the account and its `ACTIVE` status.

Role guards:

- `/api/v1/student/*` — `STUDENT` and `CLUB_ADMIN`.
- `/api/v1/leader/*` — `CLUB_ADMIN` plus per-club ownership checks.
- `/api/v1/admin/*` — `ADMIN` and `SUPER_ADMIN`.
- `/api/v1/notifications/*` and `/api/v1/uploads/*` — any authenticated user.

## Endpoints

### Platform and authentication

- `GET /`, `GET /health`, `GET /api/v1`
- `POST /api/v1/auth/register` — create a `STUDENT` account (rate limited).
- `POST /api/v1/auth/login`, `POST /refresh`, `POST /logout`
- `GET/PATCH /api/v1/auth/me`, `POST /api/v1/auth/change-password`

### Student (`/api/v1/student`)

- `GET /dashboard`
- `GET /events`, `GET /events/:id`
- `POST /events/:id/register`, `DELETE /events/:id/register`
- `GET /registrations`
- `GET /clubs`, `GET /clubs/:id`
- `POST /clubs/:id/membership`, `DELETE /clubs/:id/membership`
- `GET /announcements`, `GET /attendance`

### Club leader (`/api/v1/leader`)

- `GET /dashboard`, `GET /statistics`
- `GET /clubs`, `GET /clubs/:id`, `PATCH /clubs/:id`
- `GET/POST /events`, `GET/PATCH/DELETE /events/:id`
- `POST /events/:id/submit`, `POST /events/:id/cancel`
- `GET /events/:id/registrations`, `GET /events/:id/attendance`
- `PATCH /registrations/:id`, `PATCH /registrations/:id/attendance`
- `GET /memberships`, `PATCH /memberships/:id`

### Administrator (`/api/v1/admin`)

- `GET /dashboard`
- `GET /users`, `GET /users/:id`, `PATCH /users/:id/status`, `PATCH /users/:id/role`
- `GET /events`, `GET /events/:id`, `PATCH /events/:id`
- `PATCH /events/:id/approve`, `PATCH /events/:id/reject`, `PATCH /events/:id/status`
- `DELETE /events/:id`, `GET /events/:id/registrations`
- `GET /clubs`, `GET /clubs/:id`, `PATCH /clubs/:id/approve`, `PATCH /clubs/:id/reject`
- `PATCH /clubs/:id/status`, `DELETE /clubs/:id`
- `GET /analytics`, `GET /reports/:type` (add `?format=csv` for export)

### Notifications and uploads

- `GET /api/v1/notifications`, `GET /notifications/unread-count`
- `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`
- `DELETE /notifications/:id`
- `POST /api/v1/uploads/image` — multipart field `file`, 5 MB limit, JPEG/PNG/
  WEBP/GIF only. Returns `storage: "cloudinary" | "local"` and an absolute URL.

## Upload behavior

When `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`
are all set, images are stored in Cloudinary. Otherwise they are written under
`UPLOAD_DIR` (`backend/uploads` by default) and served by Express. Local uploads
are git-ignored.

## Environment variables

Required: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.

Optional: `NODE_ENV`, `PORT`, `FRONTEND_URL`, `TEST_DATABASE_URL`,
`ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL`, `BCRYPT_SALT_ROUNDS`, `CLOUDINARY_*`,
`SMTP_*`, `UPLOAD_DIR`, `MAX_FILE_SIZE_MB`.

See `.env.example` for defaults.

## Tests

```powershell
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

The suite runs against `campuspulse_test` and runs sequentially because the test
files share one database. Verified locally: **3 test files, 43 tests passing**,
typecheck/build passing and **0 production dependency vulnerabilities**. Tests
cover health, all role logins, authorization denials, admin workflows, student
and leader workflows, notifications, uploads and cleanup of temporary records.

## Project structure

```text
backend/
├── prisma/             schema, migrations, seed and connection check
├── src/
│   ├── config/         environment and Prisma client
│   ├── controllers/    request handlers
│   ├── middleware/     auth, uploads, errors
│   ├── routes/         API route definitions
│   ├── services/       business logic and authorization
│   ├── utils/          tokens, uploads, responses, date helpers
│   ├── validators/     Zod schemas
│   ├── app.ts
│   └── server.ts
├── tests/
├── uploads/
├── .env.example
└── prisma.config.ts
```
