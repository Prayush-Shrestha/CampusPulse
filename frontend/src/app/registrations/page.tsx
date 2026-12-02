'use client';

import Link from 'next/link';
import {
  CalendarDays,
  MapPin,
  RefreshCw,
  Ticket,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  Alert,
  ConfirmDialog,
  EmptyState,
  LoadingBlock,
  Pagination,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError, buildQuery } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { StudentRegistration } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const statuses = [
  'CONFIRMED',
  'PENDING',
  'WAITLISTED',
  'CANCELLED',
  'REJECTED',
] as const;

export default function StudentRegistrationsPage() {
  const [status, setStatus] = useState('');
  const [when, setWhen] = useState('upcoming');
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] =
    useState<StudentRegistration | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const query = buildQuery({
    status,
    when,
    page,
    limit: 10,
  });
  const { data, meta, loading, error, refresh } =
    useAdminFetch<StudentRegistration[]>(`/student/registrations${query}`);

  const runCancel = async () => {
    if (!cancelTarget) return;
    setCancelBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      await api.delete(
        `/student/events/${cancelTarget.event.id}/register`,
      );
      setNotice(
        `Your registration for "${cancelTarget.event.title}" was cancelled.`,
      );
      setCancelTarget(null);
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The registration could not be cancelled.',
      );
      setCancelTarget(null);
    } finally {
      setCancelBusy(false);
    }
  };

  const canCancel = (registration: StudentRegistration) =>
    ['CONFIRMED', 'PENDING', 'WAITLISTED'].includes(registration.status) &&
    new Date(registration.event.startAt) > new Date();

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>My registrations</h1>
          <p>
            Track every event you signed up for, review your status and cancel a
            place you no longer need.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <Link href="/events" className="admin-btn primary">
            <CalendarDays size={16} />
            Browse events
          </Link>
        </div>
      </div>

      <div className="ws-toolbar">
        <div className="admin-filter-group">
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by registration status"
          >
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {humanize(item)}
              </option>
            ))}
          </select>
          <select
            value={when}
            onChange={(event) => {
              setWhen(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by event date"
          >
            <option value="all">All dates</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
          </select>
        </div>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading registrations" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data && data.length === 0 ? (
        <EmptyState
          title="No registrations found"
          message="Register for an event and it will appear here with its current status."
        />
      ) : (
        <div className="ws-list-card">
          {data?.map((registration) => {
            const { event } = registration;
            const isPast = new Date(event.startAt) < new Date();

            return (
              <article key={registration.id} className="ws-list-row">
                <span className="admin-date-chip">
                  <b>{new Date(event.startAt).getDate()}</b>
                  <small>
                    {new Intl.DateTimeFormat('en-GB', {
                      month: 'short',
                    }).format(new Date(event.startAt))}
                  </small>
                </span>

                <div className="ws-list-copy">
                  <div className="ws-list-title">
                    <Link
                      href={`/events?event=${event.id}`}
                      className="ws-title-link"
                    >
                      {event.title}
                    </Link>
                    <StatusBadge status={registration.status} />
                    {registration.attendance ? (
                      <StatusBadge status={registration.attendance.status} />
                    ) : null}
                  </div>
                  <div className="ws-list-meta">
                    <span>
                      <CalendarDays size={13} />
                      {formatDateTime(event.startAt)}
                    </span>
                    <span>
                      <MapPin size={13} />
                      {event.isOnline ? 'Online event' : event.location}
                    </span>
                    {event.club ? (
                      <span>
                        <UsersRound size={13} />
                        {event.club.name}
                      </span>
                    ) : null}
                    <span>
                      <Ticket size={13} />
                      Registered {formatDateTime(registration.registeredAt)}
                    </span>
                  </div>
                  {registration.attendance?.checkedInAt ? (
                    <small className="ws-list-note">
                      Checked in {formatDateTime(registration.attendance.checkedInAt)}
                    </small>
                  ) : null}
                  {registration.cancelledAt ? (
                    <small className="ws-list-note">
                      Cancelled {formatDateTime(registration.cancelledAt)}
                    </small>
                  ) : null}
                </div>

                <div className="ws-list-actions">
                  {registration.status === 'CANCELLED' ||
                  registration.status === 'REJECTED' ? (
                    <Link
                      href={`/events?event=${event.id}`}
                      className="admin-btn ghost small"
                    >
                      View event
                    </Link>
                  ) : isPast ? (
                    <span className="ws-muted-note">Event ended</span>
                  ) : null}
                  {canCancel(registration) ? (
                    <button
                      type="button"
                      className="admin-btn danger small"
                      onClick={() => setCancelTarget(registration)}
                    >
                      <X size={14} />
                      Cancel
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {meta ? (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          onPage={setPage}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel registration"
        message={
          cancelTarget
            ? `Cancel your registration for "${cancelTarget.event.title}"? A waitlisted student may take your place.`
            : ''
        }
        confirmLabel="Cancel registration"
        loading={cancelBusy}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => void runCancel()}
      />
    </div>
  );
}
