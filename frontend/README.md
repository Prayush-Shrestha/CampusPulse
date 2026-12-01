# CampusPulse — Campus Event & Club Management System

A Next.js 15 dashboard for university events, student clubs, registrations,
attendance, announcements and reports, with a database-backed administrator
console for Phase 6.

## Technology stack

- Next.js 15 App Router
- React 19
- TypeScript
- Plain CSS in `src/app/globals.css`
- Lucide React icons
- Custom SVG charts (no chart library)

The CampusPulse API lives in `../backend`.

## Getting started

1. Install Node.js 22.12 or newer.
2. Open the `frontend` folder in VS Code.
3. Run `npm install`.
4. Start the API from `../backend` with `npm run db:start` and `npm run dev`.
5. Run `npm run dev` here.
6. Visit http://localhost:3000.

The frontend calls `http://localhost:5000/api/v1` by default. Override it with
`NEXT_PUBLIC_API_BASE_URL` if the API runs elsewhere. Session cookies require the
API's `FRONTEND_URL` to match the frontend origin and CORS credentials to remain
enabled.

## Administrator console

Sign in at `/login` with an administrator account, then use `/admin`. Visiting
`/admin` without a session redirects to `/login?next=%2Fadmin`; signing in again
redirects back to the requested page.

Demo accounts:

| Role | Email | Password |
|---|---|---|
| `SUPER_ADMIN` | `superadmin@campuspulse.local` | `SuperAdmin@123` |
| `ADMIN` | `admin@campuspulse.local` | `Admin@12345` |

Student and club-leader accounts are rejected by the API and cannot use the
console. These credentials are for local development only.

### Admin pages

- `/admin` — database-derived overview: eight live statistics cards, registration
  activity chart, attendance donut, upcoming events, pending event and club
  approvals, and recent audit activity.
- `/admin/users` — searchable and filterable user table, profile details, account
  activation/deactivation and super-admin role changes.
- `/admin/events` — event catalogue with status and category filters, detail
  review, approval/rejection with reasons, editing, lifecycle status changes,
  deletion confirmation and paginated registrations.
- `/admin/clubs` — club directory with status and category filters, club detail,
  approval/rejection with reasons, status changes and deletion confirmation.
- `/admin/analytics` — monthly event creation, user sign-ups, cumulative user
  growth, registration activity, attendance statistics, status mix, popular
  events and active clubs, with a 3–36 month range selector.
- `/admin/reports` — event, user, club, attendance and registration reports with
  search, category/status and date filters, pagination and full CSV export.

The admin shell includes a responsive sidebar, topbar breadcrumbs, notification
dropdown for pending approvals and a profile menu with sign-out. Destructive
actions use confirmation dialogs. All data is loaded from the API; nothing is
hardcoded or simulated.

## Legacy workspace pages

The Phase 1–5 scaffold pages remain available outside `/admin`:

- `/` Overview dashboard
- `/events` Event management
- `/clubs` Club management
- `/registrations` Registration management
- `/attendance` Attendance tracking
- `/announcements` Campus announcements
- `/reports` Reports and analytics
- `/settings` Workspace settings

These pages are preserved for later phases and do not yet use the live APIs.

## Session handling

The API sets httpOnly `campuspulse_access` and `campuspulse_refresh` cookies. The
browser client sends cookies with every request and automatically retries once
after a `401` by calling `/auth/refresh`. `src/middleware.ts` performs an early
cookie-presence check for `/admin` and `/login`; the protected admin layout also
verifies the signed-in user's role before rendering.

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
```

The production build generates 18 routes, including the six admin pages, login,
the preserved workspace pages and `_not-found`.

## Current status

Phase 6 is complete: a responsive, database-backed administrator console with
authentication, RBAC, user/event/club management, approvals, analytics, CSV
reports and audit logging. Phase 7 has not been started.
