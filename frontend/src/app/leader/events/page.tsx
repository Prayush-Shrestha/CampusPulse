'use client';

import Link from 'next/link';
import {
  CalendarDays,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Alert,
  ConfirmDialog,
  EmptyState,
  LoadingBlock,
  Modal,
  Pagination,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import LeaderEventForm from '@/components/workspace/LeaderEventForm';
import { api, ApiError, buildQuery } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { LeaderClub, LeaderEvent } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const statuses = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
] as const;

const categories = [
  'WORKSHOP',
  'SPORTS',
  'CAREER',
  'CULTURAL',
  'ACADEMIC',
  'SOCIAL',
  'SERVICE',
  'TECHNOLOGY',
  'OTHER',
] as const;

const editable = (status: string) =>
  ['DRAFT', 'REJECTED', 'PUBLISHED'].includes(status);

const submittable = (event: LeaderEvent) =>
  event.status === 'REJECTED' ||
  (event.status === 'DRAFT' && !event.submittedAt);

export default function LeaderEventsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [clubFilter, setClubFilter] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeaderEvent | null>(null);
  const [cancelTarget, setCancelTarget] = useState<LeaderEvent | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LeaderEvent | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('create') === '1') {
      setEditing(null);
      setFormOpen(true);
      window.history.replaceState(null, '', '/leader/events');
    }
  }, []);

  const query = buildQuery({
    search: debouncedSearch,
    status,
    category,
    clubId: clubFilter,
    page,
    limit: 10,
  });
  const { data, meta, loading, error, refresh } =
    useAdminFetch<LeaderEvent[]>(`/leader/events${query}`);
  const { data: clubs } = useAdminFetch<LeaderClub[]>('/leader/clubs');

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
    setNotice(null);
    setActionError(null);
  };

  const openEdit = (event: LeaderEvent) => {
    setEditing(event);
    setFormOpen(true);
    setNotice(null);
    setActionError(null);
  };

  const submitEvent = async (event: LeaderEvent) => {
    setBusyId(event.id);
    setNotice(null);
    setActionError(null);

    try {
      await api.post(`/leader/events/${event.id}/submit`);
      setNotice(`"${event.title}" was submitted for administrator approval.`);
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be submitted.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const runCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.post(`/leader/events/${cancelTarget.id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
      setNotice(`"${cancelTarget.title}" was cancelled.`);
      setCancelTarget(null);
      setCancelReason('');
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be cancelled.',
      );
      setCancelTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.delete(`/leader/events/${deleteTarget.id}`);
      setNotice(`The draft "${deleteTarget.title}" was deleted.`);
      setDeleteTarget(null);
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be deleted.',
      );
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Events</h1>
          <p>
            Draft, submit and manage events for the clubs you lead. Submitted
            drafts appear in the administrator approval queue.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            type="button"
            className="admin-btn primary"
            onClick={openCreate}
            disabled={Boolean(clubs && clubs.length === 0)}
            title={
              clubs && clubs.length === 0
                ? 'You need a club leadership assignment first'
                : undefined
            }
          >
            <Plus size={16} />
            Create event
          </button>
        </div>
      </div>

      <div className="ws-toolbar">
        <div className="admin-search ws-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search events by title, description or location"
            aria-label="Search events"
          />
        </div>
        <div className="admin-filter-group">
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {humanize(item)}
              </option>
            ))}
          </select>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {humanize(item)}
              </option>
            ))}
          </select>
          <select
            value={clubFilter}
            onChange={(event) => {
              setClubFilter(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by club"
          >
            <option value="">All my clubs</option>
            {clubs?.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading your events" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data && data.length === 0 ? (
        <EmptyState
          title="No events found"
          message="Create your first event or adjust the search and filters."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Registered</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((event) => (
                <tr key={event.id}>
                  <td>
                    <div className="table-primary">
                      <Link
                        href={`/leader/events/${event.id}`}
                        className="ws-title-link"
                      >
                        {event.title}
                      </Link>
                      <small>
                        {event.club?.name ?? 'Campus event'} &middot;{' '}
                        {humanize(event.category)}
                      </small>
                      {event.submittedAt &&
                      event.status === 'DRAFT' ? (
                        <small className="ws-list-note">
                          Submitted {formatDateTime(event.submittedAt)}
                        </small>
                      ) : null}
                      {event.rejectionReason ? (
                        <small className="ws-list-note danger">
                          Rejected: {event.rejectionReason}
                        </small>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    <div className="table-primary">
                      <span>{formatDateTime(event.startAt)}</span>
                      <small>{event.location}</small>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={event.status} />
                    {event.status === 'DRAFT' && event.submittedAt ? (
                      <div>
                        <small className="ws-list-note">Awaiting approval</small>
                      </div>
                    ) : null}
                  </td>
                  <td>
                    {event._count.registrations}
                    {event.capacity !== null
                      ? ` / ${event.capacity}`
                      : ''}
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <Link
                        href={`/leader/events/${event.id}`}
                        className="admin-icon-btn"
                        title="View event"
                        aria-label={`View ${event.title}`}
                      >
                        <Eye size={16} />
                      </Link>
                      {editable(event.status) ? (
                        <button
                          type="button"
                          className="admin-icon-btn"
                          title="Edit event"
                          aria-label={`Edit ${event.title}`}
                          onClick={() => openEdit(event)}
                        >
                          <Pencil size={16} />
                        </button>
                      ) : null}
                      {submittable(event) ? (
                        <button
                          type="button"
                          className="admin-btn primary small"
                          disabled={busyId === event.id}
                          onClick={() => void submitEvent(event)}
                        >
                          <Send size={14} />
                          {busyId === event.id
                            ? 'Submitting...'
                            : event.status === 'REJECTED'
                              ? 'Resubmit'
                              : 'Submit'}
                        </button>
                      ) : null}
                      {['PUBLISHED', 'ONGOING'].includes(event.status) ? (
                        <button
                          type="button"
                          className="admin-btn ghost small"
                          onClick={() => {
                            setCancelTarget(event);
                            setCancelReason('');
                          }}
                        >
                          <XCircle size={14} />
                          Cancel
                        </button>
                      ) : null}
                      {['DRAFT', 'REJECTED'].includes(event.status) ? (
                        <button
                          type="button"
                          className="admin-icon-btn danger"
                          title="Delete draft"
                          aria-label={`Delete ${event.title}`}
                          onClick={() => setDeleteTarget(event)}
                        >
                          <Trash2 size={16} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

      <LeaderEventForm
        open={formOpen}
        event={editing}
        clubs={clubs ?? []}
        onClose={() => setFormOpen(false)}
        onSaved={(message) => {
          setFormOpen(false);
          setEditing(null);
          setNotice(message);
          refresh();
        }}
      />

      <Modal
        open={Boolean(cancelTarget)}
        title="Cancel event"
        description={
          cancelTarget
            ? `"${cancelTarget.title}" will be marked as cancelled and registered students will be notified.`
            : undefined
        }
        onClose={busy ? () => undefined : () => setCancelTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setCancelTarget(null)}
              disabled={busy}
            >
              Keep event
            </button>
            <button
              type="button"
              className="admin-btn danger"
              onClick={() => void runCancel()}
              disabled={busy}
            >
              {busy ? 'Cancelling...' : 'Cancel event'}
            </button>
          </>
        }
      >
        <label className="admin-field">
          <span>Reason (optional)</span>
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            maxLength={500}
            placeholder="Explain why the event cannot go ahead."
          />
          <small>This reason is included in the student notification.</small>
        </label>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete draft event"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? This cannot be undone. Drafts with registrations must be cancelled instead.`
            : ''
        }
        confirmLabel="Delete draft"
        loading={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void runDelete()}
      />

      <p className="ws-muted-note">
        <CalendarDays size={13} /> Events with registrations cannot be deleted;
        cancel them instead so students are notified.
      </p>
    </div>
  );
}
