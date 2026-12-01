# CampusPulse Backend

REST API for the CampusPulse campus event and club management system.

## Current status

**Phase 6 complete:** database-backed administrator API with dashboard metrics,
user, event and club management, approval and rejection workflows, analytics,
CSV reports, audit logging and 33 passing tests.

**Phase 5 complete:** JWT authentication with httpOnly access/refresh cookies,
bcrypt password hashing, refresh-token rotation and RBAC middleware.

**Phase 4 complete:** full Prisma data model, enums, referential actions, unique
and check constraints, initial migration, and idempotent seed data.

**Phases 1–3 complete:** backend scaffold, environment validation, Express
application, security middleware, health endpoint, consistent 404/error
responses, portable PostgreSQL 17.12 and Prisma 7 tooling.

Phase 7 has not been started. Student and club-leader accounts are denied the
`/api/v1/admin/*` APIs; only `ADMIN` and `SUPER_ADMIN` may sign in to the
administrator portal.

## Requirements

- Node.js **22.12+**
- npm 10+
- PostgreSQL 17

## Setup

```bash
cd backend
npm install
copy .env.example .env
```

Generate two different JWT secrets of at least 32 characters and place them in `.env`. The API rejects the placeholder values from `.env.example` until they are replaced.

### Local PostgreSQL

CampusPulse uses a portable PostgreSQL 17.12 distribution stored in the ignored
`.local/` directory at the repository root. It listens on **port 5434**, so it
does not conflict with other PostgreSQL instances on this machine.

The cluster and databases (`campuspulse` and `campuspulse_test`) are already
initialized. Use the lifecycle scripts from `backend/`:

```bash
npm run db:start
npm run db:status
npm run db:stop
npm run db:restart
```

Connection details:

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5434` |
| User | `campuspulse` |
| Password | `campuspulse` |
| Development database | `campuspulse` |
| Test database | `campuspulse_test` |

The PostgreSQL binaries, cluster data, and log live in `.local/` and are not
committed. To recreate them, download the
`postgresql-17.12-1-windows-x64-binaries.zip` archive from EnterpriseDB,
extract it into `.local/pgsql`, run `initdb` into `.local/pgdata`, and set
`port = 5434` in `.local/pgdata/postgresql.conf`.

### Database verification

```bash
npm run db:check
```

This opens a real Prisma connection and runs a query against `DATABASE_URL`.
It prints the host, port, and database name on success.

### Migrations

```bash
npm run db:migrate     # create/apply a development migration
npm run db:deploy      # apply existing migrations (production)
npm run db:studio      # browse data in Prisma Studio
```

Prisma 7 configuration lives in `prisma.config.ts`; the schema is
`prisma/schema.prisma`. Migrations:

- `prisma/migrations/20261130010347_init` — initial data model.
- `prisma/migrations/20261201043821_admin_approvals` — adds `REJECTED` states
  and the `rejectionReason` columns for events and clubs.

Apply migrations to the test database before running the integration suite:

```bash
$env:DATABASE_URL='postgresql://campuspulse:campuspulse@localhost:5434/campuspulse_test?schema=public'
npx prisma migrate deploy
```

## Data model

| Table | Purpose |
|---|---|
| `users` | Students, club admins, admins, and the super admin |
| `refresh_tokens` | Rotatable JWT refresh-token records |
| `clubs` | Student clubs and their approval status |
| `club_memberships` | Club membership and leadership roles |
| `events` | Campus events, schedules, capacity, and publishing state |
| `event_registrations` | Student sign-ups and waitlist state |
| `attendance` | Per-event attendance and check-in records |
| `announcements` | Campus, club, and event announcements |
| `audit_logs` | Administrative action history |
| `system_settings` | Key/value campus configuration |

Enum groups:

- Identity: `Role`, `UserStatus`
- Clubs: `ClubCategory`, `ClubStatus`, `ClubMemberRole`, `MembershipStatus`
- Events: `EventCategory`, `EventStatus`, `RegistrationStatus`, `AttendanceStatus`
- Announcements: `AnnouncementAudience`, `AnnouncementPriority`, `AnnouncementStatus`

Key constraints:

- Unique user email and student ID, club name and slug, event slug.
- One membership per user per club, one registration per user per event, and
  one attendance record per user per event.
- Foreign keys use explicit `Cascade`, `Restrict`, or `SetNull` actions.
- `clubs.rejectionReason` and `events.rejectionReason` retain the administrator
  decision for rejected submissions.
- Seven database check constraints cover year level, event chronology,
  capacity, registration deadlines, announcement publication and expiry, and
  attendance check-in timestamps.

## Seed data

```bash
npm run db:seed
```

The seed is idempotent and can be run repeatedly. It creates 24 users, 6
clubs, 46 memberships, 11 events, 115 registrations, 31 attendance records,
and 9 announcements, plus audit entries and campus settings.

Demo accounts:

| Role | Email | Password |
|---|---|---|
| `SUPER_ADMIN` | `superadmin@campuspulse.local` | `SuperAdmin@123` |
| `ADMIN` | `admin@campuspulse.local` | `Admin@12345` |
| `CLUB_ADMIN` | `clubadmin@campuspulse.local` | `ClubAdmin@123` |
| `STUDENT` | `student@campuspulse.local` | `Student@12345` |

These credentials are for local development only. The seed refuses to run
when `NODE_ENV=production` unless `ALLOW_DEMO_SEED=true` is set, and all demo
passwords must be changed before any real deployment.

Start development:

```bash
npm run dev
```

Verify:

```bash
curl http://localhost:5000/health
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the API with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled API |
| `npm run typecheck` | TypeScript check without emitting |
| `npm test` | Run Vitest tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply existing migrations |
| `npm run db:seed` | Seed idempotent demo data (development only) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:check` | Verify a real Prisma database connection |
| `npm run db:start` | Start the local PostgreSQL server |
| `npm run db:stop` | Stop the local PostgreSQL server |
| `npm run db:restart` | Restart the local PostgreSQL server |
| `npm run db:status` | Show local PostgreSQL server status |

## Environment

Required variables:

- `DATABASE_URL` — defaults to `postgresql://campuspulse:campuspulse@localhost:5434/campuspulse?schema=public`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `PORT`
- `FRONTEND_URL`

Token and password settings (defaults shown):

- `ACCESS_TOKEN_TTL=15m`
- `REFRESH_TOKEN_TTL=7d`
- `BCRYPT_SALT_ROUNDS=12`

Optional:

- `TEST_DATABASE_URL` — defaults to the `campuspulse_test` database on port `5434`

Optional integrations stay disabled when their credentials are empty:

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`

Never commit `backend/.env`.

## Structure

```text
backend/
├── prisma/
│   ├── migrations/
│   ├── schema.prisma
│   ├── seed.ts
│   └── check-db.ts
├── src/
│   ├── config/
│   │   ├── env.ts
│   │   └── prisma.ts
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── validators/
│   ├── types/
│   ├── app.ts
│   └── server.ts
├── tests/
├── uploads/
├── .env.example
├── package.json
├── prisma.config.ts
├── tsconfig.json
├── tsconfig.build.json
└── vitest.config.ts
```

## Authentication

Administrator authentication uses bcrypt password hashes and short-lived JWT
access tokens. Successful sign-in sets two `httpOnly` cookies:

| Cookie | Purpose |
|---|---|
| `campuspulse_access` | 15-minute JWT access token (`ACCESS_TOKEN_TTL`) |
| `campuspulse_refresh` | 7-day rotating refresh token (`REFRESH_TOKEN_TTL`) |

The refresh token is stored as a hash in `refresh_tokens`; every refresh rotates
the token and revokes the previous one, so replaying a used token returns `401`.
Logout clears both cookies and revokes the stored refresh token.

The API also accepts `Authorization: Bearer <access-token>` for API testing.
Only `ADMIN` and `SUPER_ADMIN` accounts may sign in. Student and club-leader
accounts receive `403 Forbidden`, even if they hold a valid token, because admin
routes are protected by `authenticate` and `requireAdmin` middleware.

Role changes require `SUPER_ADMIN`; administrators cannot change their own role
and `SUPER_ADMIN` accounts are protected from role or status changes.

All admin responses include `success`, `message` and `data`, plus `meta` for
paginated lists:

```json
{
  "success": true,
  "message": "Users retrieved successfully",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 24,
    "totalPages": 3,
    "hasNext": true,
    "hasPrev": false
  }
}
```

CSV report responses use `Content-Type: text/csv` and an attachment
`Content-Disposition` filename instead of the JSON envelope.

## Endpoints

### Platform

- `GET /` — API identity
- `GET /health` — health check
- `GET /api/v1` — API version metadata

### Authentication (`/api/v1/auth`)

- `POST /login` — sign in; accepts `{ email, password }`, sets session cookies.
  Rate limited to 10 attempts per 15 minutes outside tests.
- `POST /refresh` — rotate the refresh token and issue a new access token.
- `POST /logout` — revoke the refresh token and clear session cookies.
- `GET /me` — current authenticated user.

### Administrator (`/api/v1/admin`)

Every route requires an authenticated `ADMIN` or `SUPER_ADMIN`.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/dashboard` | Database-derived statistics, six-month trends, pending approvals, upcoming events and recent audit activity |
| `GET` | `/users` | Paginated users with `search`, `role` and `status` filters |
| `GET` | `/users/:id` | Full user profile with memberships and registrations |
| `PATCH` | `/users/:id/status` | Set `ACTIVE`, `INACTIVE` or `SUSPENDED` |
| `PATCH` | `/users/:id/role` | Change role (super admin only) |
| `GET` | `/events` | Paginated events with `search`, `status`, `category`, `clubId` and `from`/`to` filters |
| `GET` | `/events/:id` | Event details, registration summary and attendance summary |
| `PATCH` | `/events/:id` | Validate and update editable event fields |
| `PATCH` | `/events/:id/approve` | Approve a draft/rejected event and publish it |
| `PATCH` | `/events/:id/reject` | Reject with a required `reason` (5–1000 characters) |
| `PATCH` | `/events/:id/status` | Move through `DRAFT`/`PUBLISHED`/`ONGOING`/`COMPLETED`/`CANCELLED` |
| `DELETE` | `/events/:id` | Delete an event and its dependent records |
| `GET` | `/events/:id/registrations` | Paginated registrations with `search` and `status` |
| `GET` | `/clubs` | Paginated clubs with `search`, `status`, `category` and date filters |
| `GET` | `/clubs/:id` | Club details, memberships and events |
| `PATCH` | `/clubs/:id/approve` | Approve a club request (`PENDING`/`REJECTED` → `ACTIVE`) |
| `PATCH` | `/clubs/:id/reject` | Reject with a required `reason` (5–1000 characters) |
| `PATCH` | `/clubs/:id/status` | Set `ACTIVE`, `INACTIVE` or `ARCHIVED` |
| `DELETE` | `/clubs/:id` | Delete a club; dependent memberships are removed |
| `GET` | `/analytics?months=3..36` | Monthly events/users/registrations, cumulative growth, attendance, status mix, popular events and active clubs |
| `GET` | `/reports/:type` | Generate an `events`, `users`, `clubs`, `attendance` or `registrations` report with `search`, `category`, `status`, `from`, `to` and pagination |
| `GET` | `/reports/:type?format=csv` | Export every matching row as CSV |

Event `DRAFT` status represents a submission awaiting approval. Rejections store
the reason and the organiser can resubmit after the requested changes. All
mutating administrator actions are written to `audit_logs`.

### Errors

```json
{
  "success": false,
  "message": "An error occurred",
  "errors": []
}
```

Validation errors return `400`, missing/invalid sessions `401`, insufficient
roles `403`, missing records `404`, conflicts (duplicate email, slug or student
ID) `409`, and unexpected failures `500`.

## Tests

```bash
npm test
```

The suite runs against `TEST_DATABASE_URL` (`campuspulse_test`) and covers:

- Health and API metadata.
- Administrator login, cookie flags, invalid credentials, denied student and
  club-leader login, refresh rotation, replay rejection, logout and `/auth/me`.
- Unauthenticated `401` and role-based `403` admin access.
- Dashboard statistics compared against direct Prisma counts.
- User search/filter/pagination, profiles, status changes and role protections.
- Event filtering, approval, rejection reasons, editing, status transitions,
  deletion, registration listing and student denial.
- Club filtering, approval, rejection, status changes and deletion.
- Analytics series totals checked against database counts and sort order.
- Every report type, report filters, empty ranges and CSV headers.

Temporary records created by the tests are deleted in `afterAll`; seeded records
are left untouched.

## Next phase

Phase 7 has not been started. Phase 6 is the current implementation baseline.
