'use client';

import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  Clock,
  Plus,
  RefreshCw,
  Ticket,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import {
  Alert,
  Avatar,
  ConfirmDialog,
  EmptyState,
  LoadingBlock,
  StatusBadge,
} from '@/components/admin/ui';
import { api, ApiError } from '@/lib/api';
import {
  formatDateTime,
  formatNumber,
  formatPercent,
  timeAgo,
} from '@/lib/format';
import type { LeaderDashboardData } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

interface MembershipDecision {
  id: string;
  name: string;
  status: 'ACTIVE' | 'REJECTED';
}

export default function LeaderDashboardPage() {
  const { data, loading, error, refresh } =
    useAdminFetch<LeaderDashboardData>('/leader/dashboard');
  const [decision, setDecision] = useState<MembershipDecision | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const runDecision = async () => {
    if (!decision) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      await api.patch(`/leader/memberships/${decision.id}`, {
        status: decision.status,
      });
      setNotice(
        decision.status === 'ACTIVE'
          ? `${decision.name} is now a club member.`
          : `${decision.name}'s membership request was declined.`,
      );
      setDecision(null);
      refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The membership could not be updated.',
      );
      setDecision(null);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return <LoadingBlock label="Loading your leadership dashboard" />;
  }

  if (error || !data) {
    return (
      <div className="admin-page">
        <Alert>{error ?? 'Your dashboard could not be loaded.'}</Alert>
        <button type="button" className="admin-btn primary" onClick={refresh}>
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  const { stats } = data;
  const cards = [
    {
      key: 'clubs',
      label: 'Clubs led',
      value: formatNumber(stats.clubs),
      note: 'Active leadership roles',
      icon: Building2,
    },
    {
      key: 'upcoming',
      label: 'Upcoming events',
      value: formatNumber(stats.upcomingEvents),
      note: `${stats.pendingApproval} awaiting approval`,
      icon: CalendarDays,
    },
    {
      key: 'registrations',
      label: 'Registrations',
      value: formatNumber(stats.totalRegistrations),
      note: 'Across all your events',
      icon: Ticket,
    },
    {
      key: 'memberships',
      label: 'Pending members',
      value: formatNumber(stats.pendingMembershipRequests),
      note: 'Waiting for your review',
      icon: UserPlus,
    },
    {
      key: 'attendance',
      label: 'Attendance rate',
      value: formatPercent(stats.attendanceRate),
      note: 'Present or late',
      icon: Activity,
    },
  ];

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Club leadership</h1>
          <p>
            Manage your clubs, publish events and keep your members engaged.
            Updated {timeAgo(data.generatedAt)}.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <Link href="/leader/events?create=1" className="admin-btn primary">
            <Plus size={16} />
            Create event
          </Link>
        </div>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}

      <div className="admin-stat-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.key} className="admin-stat-card">
              <span className={`admin-stat-icon ${card.key}`}>
                <Icon size={18} />
              </span>
              <div className="admin-stat-copy">
                <small>{card.label}</small>
                <strong>{card.value}</strong>
                <span>{card.note}</span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="ws-two-col">
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Upcoming events</h2>
              <p>The next activities across your clubs.</p>
            </div>
            <Link href="/leader/events" className="admin-btn ghost small">
              Manage events
            </Link>
          </div>

          {data.upcomingEvents.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              message="Create an event and submit it for approval to get it on the calendar."
            />
          ) : (
            <div className="ws-event-list">
              {data.upcomingEvents.map((event) => (
                <Link
                  key={event.id}
                  href={`/leader/events/${event.id}`}
                  className="ws-event-row"
                >
                  <span className="admin-date-chip">
                    <b>{new Date(event.startAt).getDate()}</b>
                    <small>
                      {new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(
                        new Date(event.startAt),
                      )}
                    </small>
                  </span>
                  <div className="ws-event-copy">
                    <b>{event.title}</b>
                    <small>
                      {event.club?.name ?? 'Campus event'} &middot;{' '}
                      {formatDateTime(event.startAt)} &middot;{' '}
                      {event._count.registrations} registered
                    </small>
                  </div>
                  <StatusBadge status={event.status} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Membership requests</h2>
              <p>Approve students waiting to join your clubs.</p>
            </div>
            <Link href="/leader/memberships" className="admin-btn ghost small">
              View all
            </Link>
          </div>

          {data.pendingMembershipRequests.length === 0 ? (
            <EmptyState
              title="No pending requests"
              message="New membership requests will appear here for review."
            />
          ) : (
            <div className="ws-request-list">
              {data.pendingMembershipRequests.map((request) => (
                <div key={request.id} className="ws-request-row">
                  <Avatar
                    firstName={request.user.firstName}
                    lastName={request.user.lastName}
                    src={request.user.avatarUrl}
                    size="sm"
                  />
                  <div className="ws-request-copy">
                    <b>
                      {request.user.firstName} {request.user.lastName}
                    </b>
                    <small>
                      {request.club.name}
                      {request.user.department
                        ? ` · ${request.user.department}`
                        : ''}
                    </small>
                    <small>{timeAgo(request.createdAt)}</small>
                  </div>
                  <div className="ws-request-actions">
                    <button
                      type="button"
                      className="admin-btn primary small"
                      onClick={() =>
                        setDecision({
                          id: request.id,
                          name: `${request.user.firstName} ${request.user.lastName}`,
                          status: 'ACTIVE',
                        })
                      }
                    >
                      <UserCheck size={14} />
                      Approve
                    </button>
                    <button
                      type="button"
                      className="admin-btn ghost small"
                      onClick={() =>
                        setDecision({
                          id: request.id,
                          name: `${request.user.firstName} ${request.user.lastName}`,
                          status: 'REJECTED',
                        })
                      }
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="ws-two-col">
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Your clubs</h2>
              <p>Membership and event totals at a glance.</p>
            </div>
            <Link href="/leader/club" className="admin-btn ghost small">
              Club settings
            </Link>
          </div>

          {data.clubs.length === 0 ? (
            <EmptyState
              title="No clubs assigned"
              message="Ask a campus administrator to assign you as a club leader."
            />
          ) : (
            <div className="ws-club-mini-list">
              {data.clubs.map((club) => (
                <Link
                  key={club.id}
                  href={`/leader/club?club=${club.id}`}
                  className="ws-club-mini"
                >
                  <span
                    className="ws-mini-icon"
                    style={
                      club.logoUrl
                        ? { backgroundImage: `url("${club.logoUrl}")` }
                        : undefined
                    }
                  >
                    {club.logoUrl ? null : club.name.charAt(0)}
                  </span>
                  <div>
                    <b>{club.name}</b>
                    <small>
                      {formatNumber(club._count.memberships)} members &middot;{' '}
                      {formatNumber(club._count.events)} events
                    </small>
                  </div>
                  <StatusBadge status={club.status} />
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Recent registrations</h2>
              <p>Students joining your events.</p>
            </div>
          </div>

          {data.recentRegistrations.length === 0 ? (
            <EmptyState
              title="No registrations yet"
              message="Once students register for your events they will show up here."
            />
          ) : (
            <div className="ws-event-list">
              {data.recentRegistrations.map((registration) => (
                <Link
                  key={registration.id}
                  href={`/leader/events/${registration.event.id}`}
                  className="ws-event-row"
                >
                  <Avatar
                    firstName={registration.user.firstName}
                    lastName={registration.user.lastName}
                    src={registration.user.avatarUrl}
                    size="sm"
                  />
                  <div className="ws-event-copy">
                    <b>
                      {registration.user.firstName} {registration.user.lastName}
                    </b>
                    <small>
                      {registration.event.title} &middot;{' '}
                      {timeAgo(registration.registeredAt)}
                    </small>
                  </div>
                  <StatusBadge status={registration.status} />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {data.notifications.length > 0 ? (
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Recent activity</h2>
              <p>Approvals, membership updates and event changes.</p>
            </div>
          </div>
          <div className="ws-activity-list">
            {data.notifications.map((notification) => (
              <div key={notification.id} className="ws-activity-row">
                <span className="ws-mini-icon">
                  <Clock size={15} />
                </span>
                <div>
                  <b>{notification.title}</b>
                  <small>{notification.message}</small>
                </div>
                <span className="ws-activity-time">
                  {timeAgo(notification.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(decision)}
        title={
          decision?.status === 'ACTIVE'
            ? 'Approve membership'
            : 'Decline membership'
        }
        message={
          decision
            ? decision.status === 'ACTIVE'
              ? `Approve ${decision.name}'s request to join your club?`
              : `Decline ${decision.name}'s request to join your club?`
            : ''
        }
        confirmLabel={decision?.status === 'ACTIVE' ? 'Approve' : 'Decline'}
        danger={decision?.status === 'REJECTED'}
        loading={busy}
        onCancel={() => setDecision(null)}
        onConfirm={() => void runDecision()}
      />
    </div>
  );
}
