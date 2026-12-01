'use client';

import {
  Building2,
  CheckCircle2,
  Eye,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
import { formatDate, formatNumber } from '@/lib/format';
import type { ClubCategory, ClubDetail, ClubSummary } from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const categories: ClubCategory[] = [
  'TECHNOLOGY',
  'ARTS',
  'SPORTS',
  'ACADEMIC',
  'ENTREPRENEURSHIP',
  'CULTURAL',
  'SERVICE',
  'MEDIA',
  'SOCIAL',
  'OTHER',
];

const editableStatuses = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;

interface ClubTarget {
  id: string;
  name: string;
  members: number;
  events: number;
}

export default function AdminClubsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [viewId, setViewId] = useState<string | null>(null);
  const [statusValue, setStatusValue] = useState('');
  const [rejectTarget, setRejectTarget] = useState<ClubTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClubTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');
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

  const path = useMemo(
    () =>
      `/admin/clubs${buildQuery({
        page,
        limit: 10,
        search: debouncedSearch,
        status,
        category,
      })}`,
    [category, debouncedSearch, page, status],
  );

  const { data: clubs, meta, loading, error, refresh } =
    useAdminFetch<ClubSummary[]>(path);
  const detail = useAdminFetch<ClubDetail>(viewId ? `/admin/clubs/${viewId}` : null);

  const targetFromClub = (club: {
    id: string;
    name: string;
    _count: { memberships: number; events: number };
  }): ClubTarget => ({
    id: club.id,
    name: club.name,
    members: club._count.memberships,
    events: club._count.events,
  });

  const handleApprove = async (target: ClubTarget) => {
    setBusy(target.id);
    setActionError(null);
    setNotice(null);
    try {
      await api.patch(`/admin/clubs/${target.id}/approve`);
      setNotice(`"${target.name}" is now an active club.`);
      refresh();
      if (viewId === target.id) detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The club could not be approved.',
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
      await api.patch(`/admin/clubs/${rejectTarget.id}/reject`, {
        reason: rejectReason.trim(),
      });
      setNotice(`"${rejectTarget.name}" was rejected with a recorded reason.`);
      setRejectTarget(null);
      setRejectReason('');
      refresh();
      if (viewId === rejectTarget.id) detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The club could not be rejected.',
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
      await api.patch(`/admin/clubs/${detail.data.id}/status`, { status: nextStatus });
      setNotice(`Club status updated to ${humanize(nextStatus)}.`);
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

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(deleteTarget.id);
    setActionError(null);
    try {
      await api.delete(`/admin/clubs/${deleteTarget.id}`);
      setNotice(`"${deleteTarget.name}" was removed from the club directory.`);
      setDeleteTarget(null);
      if (viewId === deleteTarget.id) setViewId(null);
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The club could not be removed.',
      );
    } finally {
      setBusy(null);
    }
  };

  const canDecide = (value: string) => value === 'PENDING' || value === 'REJECTED';

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Club management</h1>
          <p>
            Approve campus communities, review leadership and keep club records
            current.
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
      {actionError && !rejectTarget && !deleteTarget ? <Alert>{actionError}</Alert> : null}

      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search clubs by name, description or email..."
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
              aria-label="Filter by club status"
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="ARCHIVED">Archived</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by club category"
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

        {loading && !clubs ? (
          <LoadingBlock label="Loading clubs" />
        ) : clubs && clubs.length === 0 ? (
          <EmptyState
            title="No clubs found"
            message="Try adjusting the search or filters to find a club."
          />
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Club</th>
                    <th>Category</th>
                    <th>Leadership</th>
                    <th>Community</th>
                    <th>Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clubs?.map((club) => (
                    <tr key={club.id}>
                      <td>
                        <div className="admin-user-cell">
                          <span className="admin-club-mark">
                            <Building2 size={17} />
                          </span>
                          <div>
                            <b>{club.name}</b>
                            <small>{club.email ?? 'No contact email'}</small>
                            {club.rejectionReason ? (
                              <small className="admin-danger-text">
                                Rejected: {club.rejectionReason}
                              </small>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td>{humanize(club.category)}</td>
                      <td>
                        {club.admin ? (
                          <div className="admin-cell-stack">
                            <b>
                              {club.admin.firstName} {club.admin.lastName}
                            </b>
                            <small>{club.admin.email}</small>
                          </div>
                        ) : (
                          <span className="admin-muted">Unassigned</span>
                        )}
                      </td>
                      <td>
                        <div className="admin-cell-stack">
                          <b>{formatNumber(club._count.memberships)} members</b>
                          <small>{formatNumber(club._count.events)} events</small>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={club.status} />
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => {
                              setActionError(null);
                              setStatusValue('');
                              setViewId(club.id);
                            }}
                            title="View club"
                            aria-label={`View ${club.name}`}
                          >
                            <Eye size={16} />
                          </button>
                          {canDecide(club.status) ? (
                            <button
                              type="button"
                              className="admin-icon-btn success"
                              onClick={() => void handleApprove(targetFromClub(club))}
                              disabled={busy === club.id}
                              title="Approve club"
                              aria-label={`Approve ${club.name}`}
                            >
                              <CheckCircle2 size={16} />
                            </button>
                          ) : null}
                          {canDecide(club.status) ? (
                            <button
                              type="button"
                              className="admin-icon-btn warning"
                              onClick={() => {
                                setActionError(null);
                                setRejectReason('');
                                setRejectTarget(targetFromClub(club));
                              }}
                              disabled={busy === club.id}
                              title="Reject club"
                              aria-label={`Reject ${club.name}`}
                            >
                              <XCircle size={16} />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="admin-icon-btn danger"
                            onClick={() => {
                              setActionError(null);
                              setDeleteTarget(targetFromClub(club));
                            }}
                            title="Delete club"
                            aria-label={`Delete ${club.name}`}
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
        title="Club details"
        description="Leadership, membership and event activity for this community."
        wide
        onClose={() => {
          setViewId(null);
          setStatusValue('');
        }}
        footer={
          detail.data ? (
            <>
              <button type="button" className="admin-btn ghost" onClick={() => setViewId(null)}>
                Close
              </button>
              {canDecide(detail.data.status) ? (
                <button
                  type="button"
                  className="admin-btn subtle"
                  onClick={() => {
                    setActionError(null);
                    setRejectReason('');
                    setRejectTarget({
                      id: detail.data!.id,
                      name: detail.data!.name,
                      members: detail.data!._count.memberships,
                      events: detail.data!._count.events,
                    });
                  }}
                >
                  <XCircle size={16} />
                  Reject
                </button>
              ) : null}
              {canDecide(detail.data.status) ? (
                <button
                  type="button"
                  className="admin-btn primary"
                  onClick={() =>
                    void handleApprove({
                      id: detail.data!.id,
                      name: detail.data!.name,
                      members: detail.data!._count.memberships,
                      events: detail.data!._count.events,
                    })
                  }
                  disabled={busy === detail.data.id}
                >
                  <CheckCircle2 size={16} />
                  Approve club
                </button>
              ) : null}
              <button
                type="button"
                className="admin-btn danger"
                onClick={() =>
                  setDeleteTarget({
                    id: detail.data!.id,
                    name: detail.data!.name,
                    members: detail.data!._count.memberships,
                    events: detail.data!._count.events,
                  })
                }
              >
                <Trash2 size={16} />
                Delete
              </button>
            </>
          ) : null
        }
      >
        {detail.loading && !detail.data ? (
          <LoadingBlock label="Loading club" />
        ) : detail.error ? (
          <Alert>{detail.error}</Alert>
        ) : detail.data ? (
          <div className="admin-club-detail">
            <div className="admin-event-title-row">
              <div className="admin-club-heading">
                <span className="admin-club-mark large">
                  <Building2 size={20} />
                </span>
                <div>
                  <span className="admin-muted">
                    {humanize(detail.data.category)} &middot; Chartered{' '}
                    {formatDate(detail.data.createdAt)}
                  </span>
                  <h3>{detail.data.name}</h3>
                </div>
              </div>
              <StatusBadge status={detail.data.status} />
            </div>

            {detail.data.rejectionReason ? (
              <Alert>
                This club request was rejected. Reason: {detail.data.rejectionReason}
              </Alert>
            ) : null}

            <p className="admin-event-description">{detail.data.description}</p>

            <div className="admin-detail-grid">
              <div>
                <small>Lead administrator</small>
                <b>
                  {detail.data.admin
                    ? `${detail.data.admin.firstName} ${detail.data.admin.lastName}`
                    : 'Unassigned'}
                </b>
              </div>
              <div>
                <small>Contact email</small>
                <b>{detail.data.email ?? '—'}</b>
              </div>
              <div>
                <small>Meeting schedule</small>
                <b>{detail.data.meetingSchedule ?? 'Not set'}</b>
              </div>
              <div>
                <small>Meeting location</small>
                <b>{detail.data.meetingLocation ?? 'Not set'}</b>
              </div>
              <div>
                <small>Founded</small>
                <b>{formatDate(detail.data.foundedAt)}</b>
              </div>
              <div>
                <small>Created by</small>
                <b>
                  {detail.data.createdBy.firstName} {detail.data.createdBy.lastName}
                </b>
              </div>
            </div>

            <div className="admin-detail-counts">
              <span>
                <Users size={15} />
                <b>{detail.data._count.memberships}</b> members
              </span>
              <span>
                <b>{detail.data._count.events}</b> events
              </span>
              <span>
                <Mail size={15} />
                {detail.data.email ? 'Contact available' : 'No contact email'}
              </span>
              <span>
                <MapPin size={15} />
                {detail.data.meetingLocation ?? 'No meeting place'}
              </span>
            </div>

            <div className="admin-detail-columns">
              <div>
                <h4>Club leaders and members</h4>
                {detail.data.memberships.length === 0 ? (
                  <p className="admin-muted">No memberships recorded.</p>
                ) : (
                  <ul className="admin-detail-list scroll">
                    {detail.data.memberships.map((membership) => (
                      <li key={membership.id}>
                        <div>
                          <b>
                            {membership.user.firstName} {membership.user.lastName}
                          </b>
                          <small>
                            {humanize(membership.role)}
                            {membership.user.studentId
                              ? ` · ${membership.user.studentId}`
                              : ''}
                          </small>
                        </div>
                        <StatusBadge status={membership.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4>Recent club events</h4>
                {detail.data.events.length === 0 ? (
                  <p className="admin-muted">No events hosted yet.</p>
                ) : (
                  <ul className="admin-detail-list">
                    {detail.data.events.map((event) => (
                      <li key={event.id}>
                        <div>
                          <b>{event.title}</b>
                          <small>
                            {formatDate(event.startAt)} &middot;{' '}
                            {formatNumber(event._count.registrations)} registrations
                          </small>
                        </div>
                        <StatusBadge status={event.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="admin-status-update">
              <div>
                <h4>Update club status</h4>
                <p className="admin-muted">
                  Active clubs appear in the student directory. Inactive or archived
                  clubs are retained for records.
                </p>
              </div>
              <div className="admin-status-controls">
                <select
                  value={statusValue || detail.data.status}
                  onChange={(event) => setStatusValue(event.target.value)}
                >
                  {detail.data.status === 'PENDING' ? (
                    <option value="PENDING">Pending</option>
                  ) : null}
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
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        title="Reject club request"
        description="The requesting members will see this reason, so make it clear and actionable."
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
              Reject club
            </button>
          </>
        }
      >
        <div className="admin-form">
          {actionError ? <Alert>{actionError}</Alert> : null}
          <Field
            label="Rejection reason"
            hint={`Rejecting "${rejectTarget?.name ?? ''}". At least 5 characters.`}
          >
            <textarea
              rows={5}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Explain what the club needs to address before it can be chartered..."
              maxLength={1000}
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete club"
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
          Remove <b>{deleteTarget?.name}</b> from the club directory? This will delete{' '}
          {deleteTarget?.members ?? 0} memberships. Its {deleteTarget?.events ?? 0}{' '}
          events will be kept but unlinked from the club.
        </p>
      </Modal>
    </div>
  );
}
