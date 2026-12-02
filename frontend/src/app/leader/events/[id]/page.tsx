'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Link2,
  MapPin,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Trash2,
  UserCheck,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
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
import {
  formatDateTime,
  formatNumber,
  timeAgo,
} from '@/lib/format';
import type {
  AttendanceListData,
  LeaderClub,
  LeaderEvent,
  LeaderEventRegistration,
} from '@/lib/workspace-types';
import type { AttendanceStatus } from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

type Tab = 'overview' | 'registrations' | 'attendance';
type AttendanceRow = AttendanceListData['items'][number];

interface RegistrationResponse {
  event: {
    id: string;
    title: string;
    capacity: number | null;
    status: string;
  } | null;
  items: LeaderEventRegistration[];
}

const statusOptions = [
  'PENDING',
  'CONFIRMED',
  'WAITLISTED',
  'CANCELLED',
  'REJECTED',
] as const;

const attendanceOptions: AttendanceStatus[] = [
  'PRESENT',
  'LATE',
  'ABSENT',
  'EXCUSED',
];

const editable = (status: string) =>
  ['DRAFT', 'REJECTED', 'PUBLISHED'].includes(status);

const submittable = (event: LeaderEvent) =>
  event.status === 'REJECTED' ||
  (event.status === 'DRAFT' && !event.submittedAt);

export default function LeaderEventDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const eventId = params.id;

  const [tab, setTab] = useState<Tab>('overview');
  const [formOpen, setFormOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [registrationStatus, setRegistrationStatus] = useState('');
  const [registrationSearch, setRegistrationSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [registrationPage, setRegistrationPage] = useState(1);
  const [registrationBusyId, setRegistrationBusyId] = useState<string | null>(
    null,
  );

  const [attendanceTarget, setAttendanceTarget] =
    useState<AttendanceRow | null>(null);
  const [attendanceStatus, setAttendanceStatus] =
    useState<AttendanceStatus>('PRESENT');
  const [attendanceNotes, setAttendanceNotes] = useState('');
  const [attendanceBusy, setAttendanceBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(registrationSearch);
      setRegistrationPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [registrationSearch]);

  const eventPath = eventId ? `/leader/events/${eventId}` : null;
  const {
    data: event,
    loading: eventLoading,
    error: eventError,
    refresh: refreshEvent,
  } = useAdminFetch<LeaderEvent>(eventPath);

  const registrationQuery = buildQuery({
    status: registrationStatus,
    search: debouncedSearch,
    page: registrationPage,
    limit: 10,
  });
  const {
    data: registrations,
    meta: registrationMeta,
    loading: registrationsLoading,
    error: registrationsError,
    refresh: refreshRegistrations,
  } = useAdminFetch<RegistrationResponse>(
    eventPath ? `${eventPath}/registrations${registrationQuery}` : null,
  );

  const {
    data: attendance,
    loading: attendanceLoading,
    error: attendanceError,
    refresh: refreshAttendance,
  } = useAdminFetch<AttendanceListData>(
    eventPath ? `${eventPath}/attendance` : null,
  );

  const { data: clubs } = useAdminFetch<LeaderClub[]>('/leader/clubs');

  const refreshAll = () => {
    refreshEvent();
    refreshRegistrations();
    refreshAttendance();
  };

  const submitEvent = async () => {
    if (!event) return;
    setBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.post(`${eventPath}/submit`);
      setNotice('Event submitted for administrator approval.');
      refreshAll();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be submitted.',
      );
    } finally {
      setBusy(false);
    }
  };

  const runCancel = async () => {
    setBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.post(`${eventPath}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
      setNotice('Event cancelled. Registered students were notified.');
      setCancelOpen(false);
      setCancelReason('');
      refreshAll();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be cancelled.',
      );
      setCancelOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    setBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.delete(`${eventPath}`);
      router.replace('/leader/events');
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be deleted.',
      );
      setDeleteOpen(false);
      setBusy(false);
    }
  };

  const changeRegistration = async (
    registration: LeaderEventRegistration,
    status: 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED' | 'REJECTED',
  ) => {
    setRegistrationBusyId(registration.id);
    setNotice(null);
    setActionError(null);

    try {
      await api.patch(`/leader/registrations/${registration.id}`, { status });
      setNotice(
        `${registration.user.firstName} ${registration.user.lastName}'s registration was updated to ${status.toLowerCase()}.`,
      );
      refreshAll();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The registration could not be updated.',
      );
    } finally {
      setRegistrationBusyId(null);
    }
  };

  const openAttendance = (registration: AttendanceRow) => {
    setAttendanceTarget(registration);
    setAttendanceStatus(registration.attendance?.status ?? 'PRESENT');
    setAttendanceNotes(registration.attendance?.notes ?? '');
    setActionError(null);
  };

  const saveAttendance = async () => {
    if (!attendanceTarget) return;
    setAttendanceBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.patch(
        `/leader/registrations/${attendanceTarget.id}/attendance`,
        {
          status: attendanceStatus,
          notes: attendanceNotes.trim() || null,
        },
      );
      setNotice(
        `Attendance for ${attendanceTarget.user.firstName} ${attendanceTarget.user.lastName} was recorded as ${attendanceStatus.toLowerCase()}.`,
      );
      setAttendanceTarget(null);
      refreshAll();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'Attendance could not be recorded.',
      );
    } finally {
      setAttendanceBusy(false);
    }
  };

  if (eventLoading && !event) {
    return <LoadingBlock label="Loading event" />;
  }

  if (eventError || !event) {
    return (
      <div className="admin-page">
        <Alert>{eventError ?? 'The event could not be loaded.'}</Alert>
        <div className="admin-page-actions">
          <Link href="/leader/events" className="admin-btn ghost">
            <ArrowLeft size={16} />
            Back to events
          </Link>
          <button type="button" className="admin-btn primary" onClick={refreshEvent}>
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  }

  const regSummary = event.registrationSummary ?? {};
  const attendanceSummary = event.attendanceSummary ?? {};
  const confirmed = regSummary.CONFIRMED ?? 0;
  const capacityLeft =
    event.capacity === null ? null : Math.max(event.capacity - confirmed, 0);

  return (
    <div className="admin-page">
      <div className="ws-back-row">
        <Link href="/leader/events" className="admin-btn ghost small">
          <ArrowLeft size={14} />
          All events
        </Link>
        <span className="ws-muted-note">
          Updated {timeAgo(event.updatedAt)}
        </span>
      </div>

      <div className="admin-page-head">
        <div>
          <h1>{event.title}</h1>
          <div className="ws-detail-badges">
            <StatusBadge status={event.status} />
            <span className="badge blue">{humanize(event.category)}</span>
            {event.club ? (
              <span className="badge slate">{event.club.name}</span>
            ) : null}
            {event.status === 'DRAFT' && event.submittedAt ? (
              <span className="badge amber">Awaiting approval</span>
            ) : null}
          </div>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refreshAll}>
            <RefreshCw size={16} />
            Refresh
          </button>
          {editable(event.status) ? (
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setFormOpen(true)}
            >
              <Pencil size={16} />
              Edit
            </button>
          ) : null}
          {submittable(event) ? (
            <button
              type="button"
              className="admin-btn primary"
              onClick={() => void submitEvent()}
              disabled={busy}
            >
              <Send size={16} />
              {event.status === 'REJECTED' ? 'Resubmit' : 'Submit for approval'}
            </button>
          ) : null}
          {['PUBLISHED', 'ONGOING'].includes(event.status) ? (
            <button
              type="button"
              className="admin-btn danger"
              onClick={() => {
                setCancelReason('');
                setCancelOpen(true);
              }}
            >
              <XCircle size={16} />
              Cancel event
            </button>
          ) : null}
          {['DRAFT', 'REJECTED'].includes(event.status) ? (
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={16} />
              Delete
            </button>
          ) : null}
        </div>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}
      {event.rejectionReason ? (
        <Alert>
          <b>Administrator feedback:</b> {event.rejectionReason}
        </Alert>
      ) : null}

      <div className="admin-stat-grid">
        <article className="admin-stat-card">
          <span className="admin-stat-icon registrations">
            <ClipboardList size={18} />
          </span>
          <div className="admin-stat-copy">
            <small>Confirmed</small>
            <strong>{formatNumber(confirmed)}</strong>
            <span>
              {capacityLeft === null
                ? 'Unlimited capacity'
                : `${formatNumber(capacityLeft)} places left`}
            </span>
          </div>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-icon events">
            <Clock size={18} />
          </span>
          <div className="admin-stat-copy">
            <small>Waitlisted</small>
            <strong>{formatNumber(regSummary.WAITLISTED ?? 0)}</strong>
            <span>{formatNumber(regSummary.PENDING ?? 0)} pending</span>
          </div>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-icon attendance">
            <CheckCircle2 size={18} />
          </span>
          <div className="admin-stat-copy">
            <small>Present</small>
            <strong>
              {formatNumber(
                (attendanceSummary.PRESENT ?? 0) +
                  (attendanceSummary.LATE ?? 0),
              )}
            </strong>
            <span>{formatNumber(attendanceSummary.ABSENT ?? 0)} absent</span>
          </div>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-icon clubs">
            <CalendarDays size={18} />
          </span>
          <div className="admin-stat-copy">
            <small>Schedule</small>
            <strong className="ws-stat-date">
              {formatDateTime(event.startAt)}
            </strong>
            <span>{event.isOnline ? 'Online event' : event.location}</span>
          </div>
        </article>
      </div>

      <div className="ws-tabs" role="tablist">
        {(
          [
            ['overview', 'Overview', CalendarDays],
            [
              'registrations',
              `Registrations (${event._count.registrations})`,
              ClipboardList,
            ],
            [
              'attendance',
              `Attendance (${event._count.attendance})`,
              UserCheck,
            ],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`ws-tab${tab === key ? ' active' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="ws-two-col">
          <section className="ws-card">
            <div className="ws-card-head">
              <div>
                <h2>Event details</h2>
                <p>Everything students see about this event.</p>
              </div>
            </div>

            {event.bannerUrl ? (
              <div
                className="ws-event-banner"
                style={{ backgroundImage: `url("${event.bannerUrl}")` }}
              />
            ) : null}

            <p className="ws-detail-description">{event.description}</p>

            <div className="ws-detail-grid">
              <div>
                <small>Starts</small>
                <b>{formatDateTime(event.startAt)}</b>
              </div>
              <div>
                <small>Ends</small>
                <b>{formatDateTime(event.endAt)}</b>
              </div>
              <div>
                <small>Registration deadline</small>
                <b>{formatDateTime(event.registrationDeadline)}</b>
              </div>
              <div>
                <small>Location</small>
                <b>{event.isOnline ? 'Online event' : event.location}</b>
              </div>
              <div>
                <small>Capacity</small>
                <b>
                  {event.capacity === null
                    ? 'Unlimited'
                    : `${formatNumber(event.capacity)} places`}
                </b>
              </div>
              <div>
                <small>Registration</small>
                <b>{event.requiresRegistration ? 'Required' : 'Not required'}</b>
              </div>
              <div>
                <small>Created by</small>
                <b>
                  {event.createdBy.firstName} {event.createdBy.lastName}
                </b>
              </div>
              <div>
                <small>Submitted</small>
                <b>{formatDateTime(event.submittedAt)}</b>
              </div>
              <div>
                <small>Published</small>
                <b>{formatDateTime(event.publishedAt)}</b>
              </div>
            </div>

            {event.isOnline && event.meetingUrl ? (
              <p className="ws-detail-note">
                <Link2 size={15} />
                <a href={event.meetingUrl} target="_blank" rel="noreferrer">
                  {event.meetingUrl}
                </a>
              </p>
            ) : null}
          </section>

          <section className="ws-card">
            <div className="ws-card-head">
              <div>
                <h2>Registration summary</h2>
                <p>Live counts for this event.</p>
              </div>
            </div>

            <div className="ws-count-list">
              {[
                'CONFIRMED',
                'PENDING',
                'WAITLISTED',
                'CANCELLED',
                'REJECTED',
              ].map((status) => (
                <div key={status} className="ws-count-row">
                  <StatusBadge status={status} />
                  <b>{formatNumber(regSummary[status] ?? 0)}</b>
                </div>
              ))}
            </div>

            <div className="ws-card-head ws-subhead">
              <div>
                <h2>Attendance summary</h2>
                <p>Recorded by you and your co-organisers.</p>
              </div>
            </div>

            <div className="ws-count-list">
              {attendanceOptions.map((status) => (
                <div key={status} className="ws-count-row">
                  <StatusBadge status={status} />
                  <b>{formatNumber(attendanceSummary[status] ?? 0)}</b>
                </div>
              ))}
            </div>

            {event.club ? (
              <div className="ws-detail-club">
                <span className="ws-mini-icon">
                  <UsersRound size={16} />
                </span>
                <div>
                  <b>{event.club.name}</b>
                  <small>
                    {event.club.category
                      ? humanize(event.club.category)
                      : 'Campus club'}
                    {event.club.email ? ` · ${event.club.email}` : ''}
                  </small>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {tab === 'registrations' ? (
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Registrations</h2>
              <p>Confirm, waitlist or decline students for this event.</p>
            </div>
            <button
              type="button"
              className="admin-btn ghost small"
              onClick={refreshRegistrations}
            >
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>

          <div className="ws-toolbar">
            <div className="admin-search ws-search">
              <Search size={16} />
              <input
                value={registrationSearch}
                onChange={(changeEvent) =>
                  setRegistrationSearch(changeEvent.target.value)
                }
                placeholder="Search by name, email or student ID"
                aria-label="Search registrations"
              />
            </div>
            <select
              value={registrationStatus}
              onChange={(changeEvent) => {
                setRegistrationStatus(changeEvent.target.value);
                setRegistrationPage(1);
              }}
              aria-label="Filter registrations by status"
            >
              <option value="">All statuses</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {humanize(status)}
                </option>
              ))}
            </select>
          </div>

          {registrationsLoading && !registrations ? (
            <LoadingBlock label="Loading registrations" />
          ) : registrationsError ? (
            <Alert>{registrationsError}</Alert>
          ) : !registrations || registrations.items.length === 0 ? (
            <EmptyState
              title="No registrations found"
              message="Students who register will appear here with their current status."
            />
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Registered</th>
                    <th>Attendance</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.items.map((registration) => (
                    <tr key={registration.id}>
                      <td>
                        <div className="ws-person">
                          <Avatar
                            firstName={registration.user.firstName}
                            lastName={registration.user.lastName}
                            src={registration.user.avatarUrl}
                            size="sm"
                          />
                          <div className="table-primary">
                            <b>
                              {registration.user.firstName}{' '}
                              {registration.user.lastName}
                            </b>
                            <small>
                              {registration.user.studentId ??
                                registration.user.email}
                              {registration.user.department
                                ? ` · ${registration.user.department}`
                                : ''}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={registration.status} />
                      </td>
                      <td>{formatDateTime(registration.registeredAt)}</td>
                      <td>
                        {registration.attendance ? (
                          <StatusBadge status={registration.attendance.status} />
                        ) : (
                          <span className="ws-muted-note">Not recorded</span>
                        )}
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          {registration.status !== 'CONFIRMED' &&
                          registration.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              className="admin-btn primary small"
                              disabled={registrationBusyId === registration.id}
                              onClick={() =>
                                void changeRegistration(
                                  registration,
                                  'CONFIRMED',
                                )
                              }
                            >
                              Confirm
                            </button>
                          ) : null}
                          {registration.status !== 'WAITLISTED' &&
                          registration.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              className="admin-btn ghost small"
                              disabled={registrationBusyId === registration.id}
                              onClick={() =>
                                void changeRegistration(
                                  registration,
                                  'WAITLISTED',
                                )
                              }
                            >
                              Waitlist
                            </button>
                          ) : null}
                          {registration.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              className="admin-btn ghost small"
                              disabled={registrationBusyId === registration.id}
                              onClick={() =>
                                void changeRegistration(
                                  registration,
                                  'CANCELLED',
                                )
                              }
                            >
                              Cancel
                            </button>
                          ) : null}
                          {registration.status !== 'REJECTED' &&
                          registration.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              className="admin-icon-btn danger"
                              title="Decline registration"
                              aria-label={`Decline ${registration.user.firstName} ${registration.user.lastName}`}
                              disabled={registrationBusyId === registration.id}
                              onClick={() =>
                                void changeRegistration(
                                  registration,
                                  'REJECTED',
                                )
                              }
                            >
                              <XCircle size={15} />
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

          {registrationMeta ? (
            <Pagination
              page={registrationMeta.page}
              totalPages={registrationMeta.totalPages}
              total={registrationMeta.total}
              limit={registrationMeta.limit}
              onPage={setRegistrationPage}
            />
          ) : null}
        </section>
      ) : null}

      {tab === 'attendance' ? (
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Attendance</h2>
              <p>
                Record who attended. Confirmed and pending registrations are
                listed.
              </p>
            </div>
            <button
              type="button"
              className="admin-btn ghost small"
              onClick={refreshAttendance}
            >
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>

          {attendanceLoading && !attendance ? (
            <LoadingBlock label="Loading attendance list" />
          ) : attendanceError ? (
            <Alert>{attendanceError}</Alert>
          ) : !attendance || attendance.items.length === 0 ? (
            <EmptyState
              title="No attendees to record"
              message="Confirm student registrations first, then record attendance here."
            />
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Registration</th>
                    <th>Attendance</th>
                    <th>Checked in</th>
                    <th className="right">Record</th>
                  </tr>
                </thead>
                <tbody>
                  {attendance.items.map((registration) => (
                    <tr key={registration.id}>
                      <td>
                        <div className="ws-person">
                          <Avatar
                            firstName={registration.user.firstName}
                            lastName={registration.user.lastName}
                            src={registration.user.avatarUrl}
                            size="sm"
                          />
                          <div className="table-primary">
                            <b>
                              {registration.user.firstName}{' '}
                              {registration.user.lastName}
                            </b>
                            <small>
                              {registration.user.studentId ??
                                registration.user.email}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={registration.status} />
                      </td>
                      <td>
                        {registration.attendance ? (
                          <StatusBadge status={registration.attendance.status} />
                        ) : (
                          <span className="ws-muted-note">Not recorded</span>
                        )}
                      </td>
                      <td>
                        {formatDateTime(registration.attendance?.checkedInAt)}
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <button
                            type="button"
                            className="admin-btn ghost small"
                            onClick={() => openAttendance(registration)}
                          >
                            <RotateCcw size={14} />
                            {registration.attendance ? 'Update' : 'Record'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="ws-muted-note">
            <Clock size={13} /> Present and late marks set the check-in time
            automatically. Absent and excused marks clear it.
          </p>
        </section>
      ) : null}

      <LeaderEventForm
        open={formOpen}
        event={event}
        clubs={clubs ?? (event.club ? [event.club] : [])}
        onClose={() => setFormOpen(false)}
        onSaved={(message) => {
          setFormOpen(false);
          setNotice(message);
          refreshAll();
        }}
      />

      <Modal
        open={cancelOpen}
        title="Cancel event"
        description={`"${event.title}" will be marked as cancelled and every registered student will be notified.`}
        onClose={busy ? () => undefined : () => setCancelOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setCancelOpen(false)}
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
            onChange={(changeEvent) => setCancelReason(changeEvent.target.value)}
            maxLength={500}
            placeholder="Explain why the event cannot go ahead."
          />
          <small>This reason is included in the student notification.</small>
        </label>
      </Modal>

      <Modal
        open={Boolean(attendanceTarget)}
        title="Record attendance"
        description={
          attendanceTarget
            ? `${attendanceTarget.user.firstName} ${attendanceTarget.user.lastName} · ${event.title}`
            : undefined
        }
        onClose={attendanceBusy ? () => undefined : () => setAttendanceTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setAttendanceTarget(null)}
              disabled={attendanceBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="admin-btn primary"
              onClick={() => void saveAttendance()}
              disabled={attendanceBusy}
            >
              {attendanceBusy ? 'Saving...' : 'Save attendance'}
            </button>
          </>
        }
      >
        <div className="admin-form">
          <label className="admin-field">
            <span>Status</span>
            <select
              value={attendanceStatus}
              onChange={(changeEvent) =>
                setAttendanceStatus(changeEvent.target.value as AttendanceStatus)
              }
            >
              {attendanceOptions.map((status) => (
                <option key={status} value={status}>
                  {humanize(status)}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>Notes (optional)</span>
            <textarea
              rows={3}
              value={attendanceNotes}
              onChange={(changeEvent) => setAttendanceNotes(changeEvent.target.value)}
              maxLength={1000}
              placeholder="Anything the student should know about this record."
            />
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete draft event"
        message={`Delete "${event.title}"? This cannot be undone. Events with registrations must be cancelled instead.`}
        confirmLabel="Delete draft"
        loading={busy}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void runDelete()}
      />

      <section className="ws-card">
        <div className="ws-card-head">
          <div>
            <h2>Event location</h2>
            <p>Where students should go.</p>
          </div>
        </div>
        <p className="ws-detail-note">
          <MapPin size={15} />
          {event.isOnline
            ? event.meetingUrl ?? 'Online event — no meeting link yet.'
            : event.location}
        </p>
      </section>
    </div>
  );
}
