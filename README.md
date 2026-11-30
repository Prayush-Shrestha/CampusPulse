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

The frontend runs at `http://localhost:3000`.

See `frontend/README.md` for the existing UI overview.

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

- Frontend: existing UI scaffold, preserved and moved into `frontend/`.
- Backend: Phase 4 complete — Express app, security middleware, environment validation, native PostgreSQL 17.12, Prisma 7 models and migration, verified database connections, and idempotent seed data.
- Phase 5 adds JWT authentication, bcrypt password flows, RBAC, and auth endpoints. Business APIs and frontend integration follow in later phases.
