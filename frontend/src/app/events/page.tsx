'use client';

import {
  CalendarDays,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Ticket,
  UsersRound,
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
import { api, ApiError, buildQuery } from '@/lib/api';
import { formatDateTime, formatNumber } from '@/lib/format';
import type { StudentEvent } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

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

interface EventAction {
  type: 'register' | 'cancel';
  event: StudentEvent;
}

export default function StudentEventsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [when, setWhen] = useState('upcoming');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<StudentEvent | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [action, setAction] = useState<EventAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = buildQuery({
    search: debouncedSearch,
    category,
    when,
    page,
    limit: 12,
  });
  const { data, meta, loading, error, refresh } = useAdminFetch<StudentEvent[]>(
    `/student/events${query}`,
  );

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      const result = await api.get<StudentEvent>(`/student/events/${id}`);
      setDetail(result.data);
    } catch (cause) {
      setDetailError(
        cause instanceof ApiError ? cause.message : 'Event details could not be loaded.',
      );
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('event');
    if (id) void loadDetail(id);
  }, []);

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    if (typeof window !== 'undefined' && window.location.search.includes('event=')) {
      window.history.replaceState(null, '', '/events');
    }
  };

  const runAction = async () => {
    if (!action) return;
    setActionBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      if (action.type === 'register') {
        await api.post(`/student/events/${action.event.id}/register`);
        setNotice(`You are registered for "${action.event.title}".`);
      } else {
        await api.delete(`/student/events/${action.event.id}/register`);
        setNotice(`Your registration for "${action.event.title}" was cancelled.`);
      }

      refresh();
      if (selectedId === action.event.id) await loadDetail(action.event.id);
      setAction(null);
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The action could not be completed.',
      );
      setAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const canRegister = (event: StudentEvent) =>
    event.requiresRegistration &&
    !event.myRegistration &&
    !event.isFull &&
    event.status === 'PUBLISHED' &&
    new Date(event.startAt) > new Date();

  const canCancel = (event: StudentEvent) =>
    Boolean(
      event.myRegistration &&
        ['CONFIRMED', 'PENDING', 'WAITLISTED'].includes(
          event.myRegistration.status,
        ) &&
        new Date(event.startAt) > new Date(),
    );

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Events</h1>
          <p>Browse published campus events, view details and manage your place.</p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      <div className="ws-toolbar">
        <div className="admin-search ws-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search events, clubs or locations"
            aria-label="Search events"
          />
        </div>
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
          value={when}
          onChange={(event) => {
            setWhen(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by time"
        >
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
          <option value="all">All events</option>
        </select>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading events" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data && data.length === 0 ? (
        <EmptyState
          title="No events found"
          message="Try a different search term or filter, or check back later."
        />
      ) : (
        <div className="ws-event-grid">
          {data?.map((event) => (
            <article key={event.id} className="ws-event-card">
              <div className="ws-event-card-top">
                <span className="badge blue">{humanize(event.category)}</span>
                {event.myRegistration ? (
                  <StatusBadge status={event.myRegistration.status} />
                ) : event.isFull ? (
                  <span className="badge amber">Full</span>
                ) : (
                  <span className="badge green">Open</span>
                )}
              </div>
              <h3>{event.title}</h3>
              <p className="ws-card-desc">{event.description}</p>
              <div className="ws-event-meta">
                <span>
                  <CalendarDays size={14} />
                  {formatDateTime(event.startAt)}
                </span>
                <span>
                  <MapPin size={14} />
                  {event.location}
                </span>
                {event.club ? (
                  <span>
                    <UsersRound size={14} />
                    {event.club.name}
                  </span>
                ) : null}
              </div>
              <div className="ws-event-foot">
                <span className="ws-spots">
                  <Ticket size={14} />
                  {event.capacity === null
                    ? `${formatNumber(event.registrationCount)} registered`
                    : `${event.registrationCount}/${event.capacity} registered`}
                </span>
                <button
                  type="button"
                  className="admin-btn ghost small"
                  onClick={() => void loadDetail(event.id)}
                >
                  View details
                </button>
              </div>
            </article>
          ))}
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

      <Modal
        open={Boolean(selectedId)}
        title={detail?.title ?? 'Event details'}
        description={detail?.club?.name ?? 'Campus event'}
        onClose={closeDetail}
        wide
        footer={
          <>
            <button type="button" className="admin-btn ghost" onClick={closeDetail}>
              Close
            </button>
            {detail && canCancel(detail) ? (
              <button
                type="button"
                className="admin-btn danger"
                onClick={() => setAction({ type: 'cancel', event: detail })}
              >
                Cancel registration
              </button>
            ) : null}
            {detail && canRegister(detail) ? (
              <button
                type="button"
                className="admin-btn primary"
                onClick={() => setAction({ type: 'register', event: detail })}
              >
                Register for event
              </button>
            ) : null}
          </>
        }
      >
        {detailLoading ? (
          <LoadingBlock label="Loading event" />
        ) : detailError ? (
          <Alert>{detailError}</Alert>
        ) : detail ? (
          <div className="ws-detail">
            <div className="ws-detail-badges">
              <span className="badge blue">{humanize(detail.category)}</span>
              <StatusBadge status={detail.status} />
              {detail.myRegistration ? (
                <StatusBadge status={detail.myRegistration.status} />
              ) : null}
            </div>
            <p className="ws-detail-description">{detail.description}</p>
            <div className="ws-detail-grid">
              <div>
                <small>Starts</small>
                <b>{formatDateTime(detail.startAt)}</b>
              </div>
              <div>
                <small>Ends</small>
                <b>{formatDateTime(detail.endAt)}</b>
              </div>
              <div>
                <small>Location</small>
                <b>{detail.isOnline ? 'Online event' : detail.location}</b>
              </div>
              <div>
                <small>Registration deadline</small>
                <b>{formatDateTime(detail.registrationDeadline)}</b>
              </div>
              <div>
                <small>Capacity</small>
                <b>
                  {detail.capacity === null
                    ? 'Unlimited'
                    : `${formatNumber(detail.registrationCount)} of ${formatNumber(
                        detail.capacity,
                      )} registered`}
                </b>
              </div>
              <div>
                <small>Spots remaining</small>
                <b>
                  {detail.spotsRemaining === null
                    ? 'Open'
                    : formatNumber(detail.spotsRemaining)}
                </b>
              </div>
            </div>
            {detail.club ? (
              <div className="ws-detail-club">
                <span className="ws-mini-icon">
                  <UsersRound size={16} />
                </span>
                <div>
                  <b>{detail.club.name}</b>
                  <small>
                    {detail.club.meetingSchedule
                      ? detail.club.meetingSchedule
                      : 'Campus club'}
                    {detail.club.meetingLocation
                      ? ` · ${detail.club.meetingLocation}`
                      : ''}
                  </small>
                </div>
              </div>
            ) : null}
            {detail.isOnline && detail.meetingUrl ? (
              <p className="ws-detail-note">
                <Clock size={15} /> Meeting link:{' '}
                <a href={detail.meetingUrl} target="_blank" rel="noreferrer">
                  {detail.meetingUrl}
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(action)}
        title={action?.type === 'register' ? 'Confirm registration' : 'Cancel registration'}
        message={
          action
            ? action.type === 'register'
              ? `Register for "${action.event.title}"? Your place will be confirmed or waitlisted based on capacity.`
              : `Cancel your registration for "${action.event.title}"? A waitlisted student may take your place.`
            : ''
        }
        confirmLabel={action?.type === 'register' ? 'Register' : 'Cancel registration'}
        danger={action?.type === 'cancel'}
        loading={actionBusy}
        onCancel={() => setAction(null)}
        onConfirm={() => void runAction()}
      />
    </div>
  );
}
