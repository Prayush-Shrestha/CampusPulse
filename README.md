# CampusPulse — Campus Event & Club Management System

CampusPulse is split into two independently runnable applications:

```text
campuspulse/
├── frontend/   Next.js 15 + React 19 dashboard
├── backend/    Express 5 + TypeScript + Prisma REST API
├── scripts/    Local PostgreSQL lifecycle helper
└── .local/     Portable PostgreSQL install and data (not committed)
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:3000`. The administrator console is at
`http://localhost:3000/admin` and requires an administrator sign-in at
`http://localhost:3000/login`.

See `frontend/README.md` for the UI overview and admin console details.

## Backend

```bash
cd backend
npm install
copy .env.example .env
npm run db:start
npm run db:check
npm run db:seed
npm run dev
```

The API runs at `http://localhost:5000`.

CampusPulse uses a native, portable PostgreSQL 17.12 instance on
`localhost:5434`. Start and stop it from `backend/` with `npm run db:start`,
`npm run db:stop`, `npm run db:restart`, and `npm run db:status`.

See `backend/README.md` for environment variables, the data model, demo
accounts, database details, commands, and the current phase status.

## Current status

- **Phase 6 complete:** database-backed administrator panel with authentication,
  user, event and club management, analytics, CSV reports and audit logging.
- **Phase 5 complete:** JWT authentication with httpOnly access/refresh cookies,
  bcrypt password hashing, refresh-token rotation and role-based access control.
- **Phase 4 complete:** Prisma data model, approval migration and idempotent seed.
- **Phases 1–3 complete:** Next.js frontend, Express API scaffold, environment
  validation and the portable PostgreSQL 17.12 database.

Phase 7 has not been started. The legacy student-facing workspace pages remain
in place; Phase 6 adds a separate administrator shell under `/admin`.

### Administrator accounts

| Role | Email | Password |
|---|---|---|
| `SUPER_ADMIN` | `superadmin@campuspulse.local` | `SuperAdmin@123` |
| `ADMIN` | `admin@campuspulse.local` | `Admin@12345` |

Student (`student@campuspulse.local` / `Student@12345`) and club leader
(`clubadmin@campuspulse.local` / `ClubAdmin@123`) accounts are intentionally
denied administrator access. These credentials are for local development only.

### Phase 6 verification

```bash
cd backend
npm run typecheck
npm run build
npm test        # 33 integration and scaffold tests

cd ../frontend
npx tsc --noEmit
npm run lint
npm run build
```
