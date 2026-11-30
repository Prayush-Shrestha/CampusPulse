# CampusPulse Backend

REST API for the CampusPulse campus event and club management system.

## Current status

**Phase 4 complete:** full Prisma data model, enums, referential actions, unique and check constraints, initial migration, and idempotent seed data.

**Phase 3 complete:** native PostgreSQL 17.12, Prisma 7 client and configuration, verified database connections for development and test databases, and migration tooling.

**Phase 2 complete:** backend scaffold, dependency setup, environment validation, Express application, security middleware, health endpoint, consistent 404/error responses, and Vitest/Supertest test setup.

Authentication, business APIs, dashboards, and frontend integration are implemented in later phases.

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
`prisma/schema.prisma`. The initial migration is
`prisma/migrations/20261130010347_init`.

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

## Endpoints available now

- `GET /` — API identity
- `GET /health` — health check
- `GET /api/v1` — API version metadata

All responses use the CampusPulse envelope:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

Errors use:

```json
{
  "success": false,
  "message": "An error occurred",
  "errors": []
}
```

## Next phase

Phase 5: authentication and authorization — JWT access/refresh tokens, bcrypt
password handling, RBAC middleware, and auth endpoints.
