'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Megaphone,
  RefreshCw,
  Ticket,
  UsersRound,
} from 'lucide-react';
import { Alert, EmptyState, LoadingBlock, StatusBadge } from '@/components/admin/ui';
import { formatDate, formatDateTime, formatNumber, formatPercent, timeAgo } from '@/lib/format';
import { useAuth } from '@/lib/auth-context';
import type { StudentDashboardData } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } =
    useAdminFetch<StudentDashboardData>('/student/dashboard');

  if (loading && !data) {
    return <LoadingBlock label="Loading your campus overview" />;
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
      key: 'events',
      label: 'Upcoming events',
      value: formatNumber(stats.upcomingEvents),
      note: 'Published events ahead',
      icon: CalendarDays,
    },
    {
      key: 'registrations',
      label: 'My registrations',
      value: formatNumber(stats.myRegistrations),
      note: 'Active and waitlisted',
      icon: Ticket,
    },
    {
      key: 'clubs',
      label: 'My clubs',
      value: formatNumber(stats.activeClubMemberships),
      note: `${stats.pendingMembershipRequests} pending request(s)`,
      icon: UsersRound,
    },
    {
      key: 'attendance',
      label: 'Attendance rate',
      value: formatPercent(stats.attendanceRate),
      note: `${formatNumber(stats.attendanceRecords)} records`,
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Welcome back, {user?.firstName ?? 'student'}</h1>
          <p>
            Here is what is happening on campus. Updated {timeAgo(data.generatedAt)}.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <Link href="/events" className="admin-btn primary">
            Browse events
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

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
              <p>Discover what is next on campus.</p>
            </div>
            <Link href="/events" className="admin-btn ghost small">
              View all
            </Link>
          </div>

          {data.upcomingEvents.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              message="New events will appear here as clubs publish them."
            />
          ) : (
            <div className="ws-event-list">
              {data.upcomingEvents.map((event) => (
                <Link
                  key={event.id}
                  href={`/events?event=${event.id}`}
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
                      {formatDateTime(event.startAt)}
                    </small>
                  </div>
                  <div className="ws-event-side">
                    {event.myRegistration ? (
                      <StatusBadge status={event.myRegistration.status} />
                    ) : event.isFull ? (
                      <span className="badge amber">Full</span>
                    ) : (
                      <span className="ws-spots">
                        {event.spotsRemaining === null
                          ? 'Open'
                          : `${event.spotsRemaining} spots`}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>My registrations</h2>
              <p>Your next confirmed events.</p>
            </div>
            <Link href="/registrations" className="admin-btn ghost small">
              Manage
            </Link>
          </div>

          {data.myUpcomingRegistrations.length === 0 ? (
            <EmptyState
              title="Nothing registered yet"
              message="Register for an event to see it here."
            />
          ) : (
            <div className="ws-event-list">
              {data.myUpcomingRegistrations.map((registration) => (
                <Link
                  key={registration.id}
                  href={`/events?event=${registration.event.id}`}
                  className="ws-event-row"
                >
                  <span className="ws-mini-icon">
                    <Ticket size={16} />
                  </span>
                  <div className="ws-event-copy">
                    <b>{registration.event.title}</b>
                    <small>
                      {formatDateTime(registration.event.startAt)}
                      {registration.event.location
                        ? ` · ${registration.event.location}`
                        : ''}
                    </small>
                  </div>
                  <StatusBadge status={registration.status} />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="ws-two-col">
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>My clubs</h2>
              <p>Communities you belong to.</p>
            </div>
            <Link href="/clubs" className="admin-btn ghost small">
              Explore clubs
            </Link>
          </div>

          {data.myClubs.length === 0 ? (
            <EmptyState
              title="No club memberships"
              message="Browse clubs and request to join a community."
            />
          ) : (
            <div className="ws-event-list">
              {data.myClubs.map((membership) => (
                <Link
                  key={membership.id}
                  href={`/clubs?club=${membership.club.id}`}
                  className="ws-event-row"
                >
                  <span className="ws-mini-icon">
                    <UsersRound size={16} />
                  </span>
                  <div className="ws-event-copy">
                    <b>{membership.club.name}</b>
                    <small>
                      {membership.role.replace('_', ' ')} &middot;{' '}
                      {membership.club._count.memberships} members
                    </small>
                  </div>
                  <StatusBadge status={membership.status} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Campus announcements</h2>
              <p>Latest notices for students.</p>
            </div>
            <Link href="/announcements" className="admin-btn ghost small">
              View all
            </Link>
          </div>

          {data.announcements.length === 0 ? (
            <EmptyState
              title="No announcements"
              message="Campus updates will appear here."
            />
          ) : (
            <div className="ws-announcement-list">
              {data.announcements.map((announcement) => (
                <article key={announcement.id} className="ws-announcement">
                  <div className="ws-announcement-head">
                    <span className="ws-mini-icon">
                      <Megaphone size={16} />
                    </span>
                    <b>{announcement.title}</b>
                    <StatusBadge status={announcement.priority} />
                  </div>
                  <p>{announcement.content}</p>
                  <small>
                    {announcement.club?.name ?? 'CampusPulse'} &middot;{' '}
                    {formatDate(announcement.publishedAt)}
                  </small>
                </article>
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
              <p>Notifications from your campus account.</p>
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
    </div>
  );
}
