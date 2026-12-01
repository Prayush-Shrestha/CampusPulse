'use client';

import {
  CheckCircle2,
  Eye,
  Pencil,
  RefreshCw,
  Search,
  Ticket,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Alert,
  EmptyState,
  Field,
  LoadingBlock,
  Modal,
  Pagination,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError, buildQuery } from '@/lib/api';
import {
  formatDate,
  formatDateTime,
  formatNumber,
  toDateTimeInput,
} from '@/lib/format';
import type {
  EventCategory,
  EventDetail,
  EventRegistration,
  EventSummary,
  RegistrationStatus,
} from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const categories: EventCategory[] = [
  'WORKSHOP',
  'SPORTS',
  'CAREER',
  'CULTURAL',
  'ACADEMIC',
  'SOCIAL',
  'SERVICE',
  'TECHNOLOGY',
  'OTHER',
];

const editableStatuses = ['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'] as const;

interface ActionTarget {
  id: string;
  title: string;
}

interface EventEditForm {
  title: string;
  description: string;
  category: EventCategory;
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  location: string;
  capacity: string;
  requiresRegistration: boolean;
}

interface RegistrationResult {
  event: { id: string; title: string; capacity: number | null };
  items: EventRegistration[];
}

export default function AdminEventsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [viewId, setViewId] = useState<string | null>(null);
  const [statusValue, setStatusValue] = useState('');
  const [editForm, setEditForm] = useState<EventEditForm | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ActionTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ActionTarget | null>(null);
  const [regEvent, setRegEvent] = useState<ActionTarget | null>(null);
  const [regSearch, setRegSearch] = useState('');
  const [regDebounced, setRegDebounced] = useState('');
  const [regStatus, setRegStatus] = useState('');
  const [regPage, setRegPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setRegDebounced(regSearch.trim());
      setRegPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [regSearch]);

  const path = useMemo(
    () =>
      `/admin/events${buildQuery({
        page,
        limit: 10,
        search: debouncedSearch,
        status,
        category,
      })}`,
    [category, debouncedSearch, page, status],
  );

  const { data: events, meta, loading, error, refresh } =
    useAdminFetch<EventSummary[]>(path);
  const detail = useAdminFetch<EventDetail>(viewId ? `/admin/events/${viewId}` : null);
  const registrations = useAdminFetch<RegistrationResult>(
    regEvent
      ? `/admin/events/${regEvent.id}/registrations${buildQuery({
          page: regPage,
          limit: 8,
          search: regDebounced,
          status: regStatus,
        })}`
      : null,
  );

  const handleApprove = async (target: ActionTarget) => {
    setBusy(target.id);
    setActionError(null);
    setNotice(null);
    try {
      await api.patch(`/admin/events/${target.id}/approve`);
      setNotice(`"${target.title}" was approved and published.`);
      refresh();
      if (viewId === target.id) detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The event could not be approved.',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 5) {
      setActionError('Provide a rejection reason of at least 5 characters.');
      return;
    }
    setBusy(rejectTarget.id);
    setActionError(null);
    try {
      await api.patch(`/admin/events/${rejectTarget.id}/reject`, {
        reason: rejectReason.trim(),
      });
      setNotice(`"${rejectTarget.title}" was rejected with a recorded reason.`);
      setRejectTarget(null);
      setRejectReason('');
      refresh();
      if (viewId === rejectTarget.id) detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The event could not be rejected.',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(deleteTarget.id);
    setActionError(null);
    try {
      await api.delete(`/admin/events/${deleteTarget.id}`);
      setNotice(`"${deleteTarget.title}" was removed from the event catalogue.`);
      setDeleteTarget(null);
      if (viewId === deleteTarget.id) setViewId(null);
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The event could not be removed.',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleStatusUpdate = async () => {
    if (!detail.data) return;
    const nextStatus = statusValue || detail.data.status;
    if (nextStatus === detail.data.status) return;
    setBusy(detail.data.id);
    setActionError(null);
    try {
      await api.patch(`/admin/events/${detail.data.id}/status`, { status: nextStatus });
      setNotice(`Status updated to ${humanize(nextStatus)}.`);
      setStatusValue('');
      detail.refresh();
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The status could not be updated.',
      );
    } finally {
      setBusy(null);
    }
  };

  const openEdit = () => {
    if (!detail.data) return;
    setActionError(null);
    setEditForm({
      title: detail.data.title,
      description: detail.data.description,
      category: detail.data.category,
      startAt: toDateTimeInput(detail.data.startAt),
      endAt: toDateTimeInput(detail.data.endAt),
      registrationDeadline: toDateTimeInput(detail.data.registrationDeadline),
      location: detail.data.location,
      capacity: detail.data.capacity ? String(detail.data.capacity) : '',
      requiresRegistration: detail.data.requiresRegistration,
    });
  };

  const submitEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!viewId || !editForm) return;

    if (new Date(editForm.endAt) <= new Date(editForm.startAt)) {
      setActionError('The event end time must be after the start time.');
      return;
    }

    setBusy(viewId);
    setActionError(null);
    try {
      await api.patch(`/admin/events/${viewId}`, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        category: editForm.category,
        startAt: new Date(editForm.startAt).toISOString(),
        endAt: new Date(editForm.endAt).toISOString(),
        registrationDeadline: editForm.registrationDeadline
          ? new Date(editForm.registrationDeadline).toISOString()
          : null,
        location: editForm.location.trim(),
        capacity: editForm.capacity ? Number(editForm.capacity) : null,
        requiresRegistration: editForm.requiresRegistration,
      });
      setEditForm(null);
      setNotice('Event details were updated.');
      refresh();
      detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The event could not be updated.',
      );
    } finally {
      setBusy(null);
    }
  };

  const openRegistrations = (target: ActionTarget) => {
    setRegEvent(target);
    setRegSearch('');
    setRegDebounced('');
    setRegStatus('');
    setRegPage(1);
  };

  const canDecide = (statusValue: string) =>
    statusValue === 'DRAFT' || statusValue === 'REJECTED';

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Event management</h1>
          <p>
            Review submissions, keep event details accurate and follow registration
            activity.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError && !rejectTarget && !deleteTarget && !editForm ? (
        <Alert>{actionError}</Alert>
      ) : null}

      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search events by title, venue or club..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="admin-filter-group">
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by event status"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft / pending</option>
              <option value="PUBLISHED">Published</option>
              <option value="ONGOING">Ongoing</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by event category"
            >
              <option value="">All categories</option>
              {categories.map((option) => (
                <option key={option} value={option}>
                  {humanize(option)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error ? <Alert>{error}</Alert> : null}

        {loading && !events ? (
          <LoadingBlock label="Loading events" />
        ) : events && events.length === 0 ? (
          <EmptyState
            title="No events found"
            message="Try changing the search or filters to see other events."
          />
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Schedule</th>
                    <th>Club</th>
                    <th>Registrations</th>
                    <th>Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events?.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <div className="admin-cell-stack">
                          <b>{event.title}</b>
                          <small>
                            {humanize(event.category)} &middot; {event.location}
                          </small>
                          {event.rejectionReason ? (
                            <small className="admin-danger-text">
                              Rejected: {event.rejectionReason}
                            </small>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div className="admin-cell-stack">
                          <b>{formatDate(event.startAt)}</b>
                          <small>
                            {formatDateTime(event.startAt)} &ndash;{' '}
                            {formatDateTime(event.endAt)}
                          </small>
                        </div>
                      </td>
                      <td>{event.club?.name ?? <span className="admin-muted">Independent</span>}</td>
                      <td>
                        <div className="admin-cell-stack">
                          <b>
                            {formatNumber(event._count.registrations)}
                            {event.capacity ? ` / ${formatNumber(event.capacity)}` : ''}
                          </b>
                          <small>{formatNumber(event._count.attendance)} attended</small>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={event.status} />
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => {
                              setActionError(null);
                              setStatusValue('');
                              setViewId(event.id);
                            }}
                            title="View event"
                            aria-label={`View ${event.title}`}
                          >
                            <Eye size={16} />
                          </button>
                          {canDecide(event.status) ? (
                            <button
                              type="button"
                              className="admin-icon-btn success"
                              onClick={() => void handleApprove(event)}
                              disabled={busy === event.id}
                              title="Approve event"
                              aria-label={`Approve ${event.title}`}
                            >
                              <CheckCircle2 size={16} />
                            </button>
                          ) : null}
                          {canDecide(event.status) ? (
                            <button
                              type="button"
                              className="admin-icon-btn warning"
                              onClick={() => {
                                setActionError(null);
                                setRejectReason('');
                                setRejectTarget(event);
                              }}
                              disabled={busy === event.id}
                              title="Reject event"
                              aria-label={`Reject ${event.title}`}
                            >
                              <XCircle size={16} />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="admin-icon-btn danger"
                            onClick={() => {
                              setActionError(null);
                              setDeleteTarget(event);
                            }}
                            title="Delete event"
                            aria-label={`Delete ${event.title}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta ? (
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                limit={meta.limit}
                onPage={setPage}
              />
            ) : null}
          </>
        )}
      </section>

      <Modal
        open={Boolean(viewId)}
        title="Event details"
        description="Review the submission, update its status or edit the event information."
        wide
        onClose={() => {
          setViewId(null);
          setEditForm(null);
          setStatusValue('');
        }}
        footer={
          detail.data ? (
            <>
              <button
                type="button"
                className="admin-btn ghost"
                onClick={() => setViewId(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="admin-btn subtle"
                onClick={() => openRegistrations(detail.data!)}
              >
                <Ticket size={16} />
                Registrations
              </button>
              <button type="button" className="admin-btn subtle" onClick={openEdit}>
                <Pencil size={16} />
                Edit
              </button>
              {canDecide(detail.data.status) ? (
                <button
                  type="button"
                  className="admin-btn primary"
                  onClick={() => void handleApprove(detail.data!)}
                  disabled={busy === detail.data.id}
                >
                  <CheckCircle2 size={16} />
                  Approve event
                </button>
              ) : null}
              <button
                type="button"
                className="admin-btn danger"
                onClick={() => setDeleteTarget(detail.data!)}
              >
                <Trash2 size={16} />
                Delete
              </button>
            </>
          ) : null
        }
      >
        {detail.loading && !detail.data ? (
          <LoadingBlock label="Loading event" />
        ) : detail.error ? (
          <Alert>{detail.error}</Alert>
        ) : detail.data ? (
          <div className="admin-event-detail">
            <div className="admin-event-title-row">
              <div>
                <span className="admin-muted">
                  {humanize(detail.data.category)} &middot;{' '}
                  {detail.data.club?.name ?? 'Independent event'}
                </span>
                <h3>{detail.data.title}</h3>
              </div>
              <StatusBadge status={detail.data.status} />
            </div>

            {detail.data.rejectionReason ? (
              <Alert>
                This event was rejected. Reason: {detail.data.rejectionReason}
              </Alert>
            ) : null}

            <p className="admin-event-description">{detail.data.description}</p>

            <div className="admin-detail-grid">
              <div>
                <small>Starts</small>
                <b>{formatDateTime(detail.data.startAt)}</b>
              </div>
              <div>
                <small>Ends</small>
                <b>{formatDateTime(detail.data.endAt)}</b>
              </div>
              <div>
                <small>Registration deadline</small>
                <b>{formatDateTime(detail.data.registrationDeadline)}</b>
              </div>
              <div>
                <small>Location</small>
                <b>{detail.data.isOnline ? 'Online event' : detail.data.location}</b>
              </div>
              <div>
                <small>Capacity</small>
                <b>{detail.data.capacity ? formatNumber(detail.data.capacity) : 'Unlimited'}</b>
              </div>
              <div>
                <small>Organiser</small>
                <b>
                  {detail.data.createdBy.firstName} {detail.data.createdBy.lastName}
                </b>
              </div>
            </div>

            <div className="admin-detail-counts">
              {Object.entries(detail.data.registrationSummary).map(([key, value]) => (
                <span key={key}>
                  <b>{value}</b> {humanize(key)} registrations
                </span>
              ))}
              {Object.entries(detail.data.attendanceSummary).map(([key, value]) => (
                <span key={`attendance-${key}`}>
                  <b>{value}</b> {humanize(key)} attendance
                </span>
              ))}
            </div>

            <div className="admin-status-update">
              <div>
                <h4>Update event status</h4>
                <p className="admin-muted">
                  Track the event through its lifecycle. Rejections keep a recorded
                  reason.
                </p>
              </div>
              <div className="admin-status-controls">
                <select
                  value={statusValue || detail.data.status}
                  onChange={(event) => setStatusValue(event.target.value)}
                >
                  {detail.data.status === 'REJECTED' ? (
                    <option value="REJECTED">Rejected</option>
                  ) : null}
                  {editableStatuses.map((option) => (
                    <option key={option} value={option}>
                      {humanize(option)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="admin-btn ghost"
                  onClick={() => void handleStatusUpdate()}
                  disabled={
                    busy === detail.data.id ||
                    (statusValue || detail.data.status) === detail.data.status
                  }
                >
                  Apply
                </button>
                {canDecide(detail.data.status) ? (
                  <button
                    type="button"
                    className="admin-btn subtle"
                    onClick={() => {
                      setRejectReason('');
                      setRejectTarget(detail.data!);
                    }}
                  >
                    <XCircle size={16} />
                    Reject
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        title="Reject event"
        description="The organiser will see this reason, so be clear and constructive."
        onClose={() => setRejectTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setRejectTarget(null)}
              disabled={Boolean(busy)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="admin-btn danger"
              onClick={() => void handleReject()}
              disabled={Boolean(busy)}
            >
              Reject event
            </button>
          </>
        }
      >
        <div className="admin-form">
          {actionError ? <Alert>{actionError}</Alert> : null}
          <Field
            label="Rejection reason"
            hint={`Rejecting "${rejectTarget?.title ?? ''}". At least 5 characters.`}
          >
            <textarea
              rows={5}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Explain what needs to change before this event can be approved..."
              maxLength={1000}
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete event"
        description="This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setDeleteTarget(null)}
              disabled={Boolean(busy)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="admin-btn danger"
              onClick={() => void handleDelete()}
              disabled={Boolean(busy)}
            >
              Delete permanently
            </button>
          </>
        }
      >
        {actionError ? <Alert>{actionError}</Alert> : null}
        <p>
          Delete <b>{deleteTarget?.title}</b>? Registrations and attendance linked to
          this event will also be removed according to the database rules.
        </p>
      </Modal>

      <Modal
        open={Boolean(editForm)}
        title="Edit event"
        description="Changes are validated before they are saved to the database."
        wide
        onClose={() => setEditForm(null)}
      >
        {editForm ? (
          <form className="admin-form" onSubmit={submitEdit}>
            {actionError ? <Alert>{actionError}</Alert> : null}
            <div className="admin-form-grid">
              <Field label="Event title">
                <input
                  value={editForm.title}
                  onChange={(event) =>
                    setEditForm({ ...editForm, title: event.target.value })
                  }
                  required
                  minLength={3}
                  maxLength={200}
                />
              </Field>
              <Field label="Category">
                <select
                  value={editForm.category}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      category: event.target.value as EventCategory,
                    })
                  }
                >
                  {categories.map((option) => (
                    <option key={option} value={option}>
                      {humanize(option)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Starts">
                <input
                  type="datetime-local"
                  value={editForm.startAt}
                  onChange={(event) =>
                    setEditForm({ ...editForm, startAt: event.target.value })
                  }
                  required
                />
              </Field>
              <Field label="Ends">
                <input
                  type="datetime-local"
                  value={editForm.endAt}
                  onChange={(event) =>
                    setEditForm({ ...editForm, endAt: event.target.value })
                  }
                  required
                />
              </Field>
              <Field label="Registration deadline">
                <input
                  type="datetime-local"
                  value={editForm.registrationDeadline}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      registrationDeadline: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Location">
                <input
                  value={editForm.location}
                  onChange={(event) =>
                    setEditForm({ ...editForm, location: event.target.value })
                  }
                  required
                  minLength={2}
                />
              </Field>
              <Field label="Capacity" hint="Leave blank for unlimited capacity.">
                <input
                  type="number"
                  min={1}
                  value={editForm.capacity}
                  onChange={(event) =>
                    setEditForm({ ...editForm, capacity: event.target.value })
                  }
                />
              </Field>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={editForm.requiresRegistration}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      requiresRegistration: event.target.checked,
                    })
                  }
                />
                <span>Requires registration</span>
              </label>
            </div>
            <Field label="Description" hint="At least 10 characters.">
              <textarea
                rows={6}
                value={editForm.description}
                onChange={(event) =>
                  setEditForm({ ...editForm, description: event.target.value })
                }
                required
                minLength={10}
                maxLength={10000}
              />
            </Field>
            <div className="admin-form-actions">
              <button
                type="button"
                className="admin-btn ghost"
                onClick={() => setEditForm(null)}
                disabled={Boolean(busy)}
              >
                Cancel
              </button>
              <button type="submit" className="admin-btn primary" disabled={Boolean(busy)}>
                Save changes
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(regEvent)}
        title="Event registrations"
        description={regEvent ? regEvent.title : undefined}
        wide
        onClose={() => setRegEvent(null)}
        footer={
          <button type="button" className="admin-btn ghost" onClick={() => setRegEvent(null)}>
            Close
          </button>
        }
      >
        <div className="admin-toolbar compact">
          <label className="admin-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search attendees by name or email..."
              value={regSearch}
              onChange={(event) => setRegSearch(event.target.value)}
            />
          </label>
          <div className="admin-filter-group">
            <select
              value={regStatus}
              onChange={(event) => {
                setRegStatus(event.target.value);
                setRegPage(1);
              }}
              aria-label="Filter registrations by status"
            >
              <option value="">All registrations</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="WAITLISTED">Waitlisted</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {registrations.error ? <Alert>{registrations.error}</Alert> : null}

        {registrations.loading && !registrations.data ? (
          <LoadingBlock label="Loading registrations" />
        ) : registrations.data && registrations.data.items.length === 0 ? (
          <EmptyState
            title="No registrations"
            message="No attendees match the current filters."
          />
        ) : registrations.data ? (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Attendee</th>
                    <th>Status</th>
                    <th>Registered</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="admin-cell-stack">
                          <b>
                            {item.user.firstName} {item.user.lastName}
                          </b>
                          <small>
                            {item.user.email}
                            {item.user.studentId ? ` · ${item.user.studentId}` : ''}
                          </small>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={item.status as RegistrationStatus} />
                      </td>
                      <td>{formatDateTime(item.registeredAt)}</td>
                      <td>
                        {item.attendance ? (
                          <StatusBadge status={item.attendance.status} />
                        ) : (
                          <span className="admin-muted">Not recorded</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {registrations.meta ? (
              <Pagination
                page={registrations.meta.page}
                totalPages={registrations.meta.totalPages}
                total={registrations.meta.total}
                limit={registrations.meta.limit}
                onPage={setRegPage}
              />
            ) : null}
          </>
        ) : null}
      </Modal>
    </div>
  );
}
