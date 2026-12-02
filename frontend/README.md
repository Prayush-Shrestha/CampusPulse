# CampusPulse Frontend

Next.js 15 (App Router) + React 19 + TypeScript interface for CampusPulse. The
frontend uses live data from the Express API in `../backend`; nothing in the
completed workflows is mocked. See the [root README](../README.md) for full
project setup and the demo script.

## Getting started

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local   # optional; defaults to localhost:5000
npm run dev
```

Open `http://localhost:3000`. Start PostgreSQL and the API first:

```powershell
cd ../backend
npm run db:start
npm run dev
```

`NEXT_PUBLIC_API_BASE_URL` overrides the default API base URL
`http://localhost:5000/api/v1`. Session cookies require the API's
`FRONTEND_URL` to match the browser origin and CORS credentials to stay enabled.

## Routes

### Authentication

- `/login` — sign in for every role; redirects to `/`, `/leader` or `/admin`.
- `/register` — student self-registration.

### Student workspace

- `/` — dashboard with upcoming events, registrations, clubs and attendance.
- `/events` — searchable/filterable catalogue with detail dialogs and
  registration.
- `/clubs` — club directory, membership requests and cancellation.
- `/registrations` — upcoming and past registrations with statuses.
- `/attendance` — personal attendance history.
- `/announcements` — campus, club and event announcements.
- `/settings` — profile, avatar upload and password change.
- `/reports` — redirects to `/` (reports are administrator-only).

### Club leader workspace

- `/leader` — owned-club dashboard.
- `/leader/events` — create, edit, submit, cancel and delete events.
- `/leader/events/[id]` — event detail with registrations and attendance.
- `/leader/memberships` — approve/reject/remove membership requests.
- `/leader/club` — owned club profile and logo.
- `/leader/statistics` — club metrics.

Club leaders can also use the student workspace. The `/leader` route is guarded
in `src/middleware.ts` and re-checked by the leader layout and API.

### Administrator console

- `/admin` — live dashboard, trends, pending approvals and audit activity.
- `/admin/users` — search, filters, profiles, status and role changes.
- `/admin/events` — review, edit, approve/reject, status changes and deletion.
- `/admin/clubs` — approve/reject, status changes and deletion.
- `/admin/analytics` — 3–36 month analytics.
- `/admin/reports` — filtered reports and full CSV export.

Students and club leaders are redirected away from `/admin` by middleware and
receive `403` from the API even if they request it directly.

## Session handling

The API sets `httpOnly` `campuspulse_access` and `campuspulse_refresh` cookies.
`src/lib/api.ts` sends cookies with every request and retries once after a `401`
by calling `/auth/refresh`. `src/middleware.ts` performs an early cookie-presence
check, while layouts and API authorization perform the authoritative role checks.

## Shared UI

- `WorkspaceShell`, notification bell and responsive navigation for student and
  leader pages.
- Reusable confirmation dialogs, loading skeletons, empty states and inline
  errors.
- Workspace styling in `src/app/globals.css`, including responsive breakpoints.
- Avatar and event/club image uploads through `POST /uploads/image`; Cloudinary
  is used when the backend is configured for it, otherwise local API storage.

## Verification

```powershell
npx tsc --noEmit
npm run lint
npm run build
npm audit --omit=dev
```

Verified locally: typecheck passing, lint with no warnings, production build
with 24 routes and 0 production dependency vulnerabilities.

## Status

Phase 8 is complete for local development: student, club-leader, administrator,
notification and upload workflows are implemented against the live API. The
project is not deployed.
