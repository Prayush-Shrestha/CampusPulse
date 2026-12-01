'use client';

import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Clock,
  GraduationCap,
  MapPin,
  RefreshCw,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { BarChart, DonutChart } from '@/components/admin/charts';
import { Alert, EmptyState, LoadingBlock, humanize } from '@/components/admin/ui';
import { formatDate, formatMonth, formatNumber, formatPercent, timeAgo } from '@/lib/format';
import type { DashboardData } from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const statIcons = {
  users: Users,
  students: GraduationCap,
  clubs: Building2,
  events: CalendarDays,
  upcoming: Clock,
  approvals: ClipboardCheck,
  registrations: Ticket,
  attendance: Activity,
};

export default function AdminDashboardPage() {
  const { data, loading, error, refresh } = useAdminFetch<DashboardData>('/admin/dashboard');

  if (loading && !data) {
    return <LoadingBlock label="Loading dashboard" />;
  }

  if (error || !data) {
    return (
      <div className="admin-page">
        <Alert>{error ?? 'The dashboard could not be loaded.'}</Alert>
        <button type="button" className="admin-btn primary" onClick={refresh}>
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  const { stats, trends } = data;
  const latestTrend = trends[trends.length - 1];

  const cards = [
    {
      key: 'users',
      label: 'Total registered users',
      value: formatNumber(stats.totalUsers),
      note: `${latestTrend?.users ?? 0} joined this month`,
    },
    {
      key: 'students',
      label: 'Total students',
      value: formatNumber(stats.totalStudents),
      note: 'Student accounts on the platform',
    },
    {
      key: 'clubs',
      label: 'Total clubs',
      value: formatNumber(stats.totalClubs),
      note: `${stats.pendingClubApprovals} awaiting approval`,
    },
    {
      key: 'events',
      label: 'Total events',
      value: formatNumber(stats.totalEvents),
      note: `${stats.pendingEventApprovals} pending review`,
    },
    {
      key: 'upcoming',
      label: 'Upcoming events',
      value: formatNumber(stats.upcomingEvents),
      note: 'Published and scheduled ahead',
    },
    {
      key: 'approvals',
      label: 'Pending approvals',
      value: formatNumber(stats.pendingApprovals),
      note: 'Events and clubs combined',
    },
    {
      key: 'registrations',
      label: 'Event registrations',
      value: formatNumber(stats.totalRegistrations),
      note: `${latestTrend?.registrations ?? 0} this month`,
    },
    {
      key: 'attendance',
      label: 'Attendance rate',
      value: formatPercent(stats.attendanceRate),
      note: `${formatNumber(stats.attendanceRecords)} records tracked`,
    },
  ];

  const attendanceData = ['PRESENT', 'LATE', 'EXCUSED', 'ABSENT'].map((status) => ({
    label: humanize(status),
    value: data.attendance[status] ?? 0,
  }));

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Overview</h1>
          <p>
            A live view of campus activity, approvals and engagement. Updated{' '}
            {timeAgo(data.generatedAt)}.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <Link href="/admin/events" className="admin-btn primary">
            Review approvals
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      <div className="admin-stat-grid">
        {cards.map((card) => {
          const Icon = statIcons[card.key as keyof typeof statIcons];
          return (
            <article key={card.key} className="admin-stat-card">
              <span className={`admin-stat-icon ${card.key}`}>
                <Icon size={19} />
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

      <div className="admin-dashboard-grid">
        <section className="admin-panel admin-span-2">
          <div className="admin-panel-head">
            <div>
              <h2>Registration activity</h2>
              <p>New event registrations over the last six months</p>
            </div>
            <span className="admin-tag">
              <TrendingUp size={14} />
              {formatNumber(latestTrend?.registrations ?? 0)} this month
            </span>
          </div>
          <BarChart
            data={trends.map((trend) => ({
              label: formatMonth(trend.month),
              value: trend.registrations,
            }))}
          />
        </section>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Attendance</h2>
              <p>Across all recorded event attendance</p>
            </div>
          </div>
          <DonutChart
            data={attendanceData}
            centerLabel="attendance"
            centerValue={formatPercent(stats.attendanceRate)}
          />
        </section>
      </div>

      <div className="admin-dashboard-grid">
        <section className="admin-panel admin-span-2">
          <div className="admin-panel-head">
            <div>
              <h2>Upcoming events</h2>
              <p>The next published events on the campus calendar</p>
            </div>
            <Link href="/admin/events" className="admin-link">
              Manage events
              <ArrowRight size={14} />
            </Link>
          </div>
          {data.upcomingEvents.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              message="Published events scheduled in the future will appear here."
            />
          ) : (
            <div className="admin-upcoming-list">
              {data.upcomingEvents.map((event) => {
                const date = new Date(event.startAt);
                return (
                  <div key={event.id} className="admin-upcoming-row">
                    <span className="admin-date-chip">
                      <b>{date.getDate()}</b>
                      <small>
                        {date.toLocaleString('en-US', { month: 'short' })}
                      </small>
                    </span>
                    <div className="admin-upcoming-copy">
                      <b>{event.title}</b>
                      <span>
                        <CalendarDays size={13} />
                        {formatDate(event.startAt)}
                        <i />
                        <MapPin size={13} />
                        {event.location}
                      </span>
                    </div>
                    <div className="admin-upcoming-meta">
                      <b>
                        {formatNumber(event._count.registrations)}
                        {event.capacity ? ` / ${formatNumber(event.capacity)}` : ''}
                      </b>
                      <small>registrations</small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Recent activity</h2>
              <p>Latest audited administrator actions</p>
            </div>
          </div>
          {data.recentActivities.length === 0 ? (
            <EmptyState
              title="No activity yet"
              message="Administrator actions will be recorded here."
            />
          ) : (
            <ul className="admin-activity-list">
              {data.recentActivities.map((activity) => (
                <li key={activity.id}>
                  <span className="admin-activity-dot" />
                  <div>
                    <b>{humanize(activity.action)}</b>
                    <small>
                      {activity.user
                        ? `${activity.user.firstName} ${activity.user.lastName}`
                        : 'System'}{' '}
                      &middot; {activity.entityType}
                    </small>
                    <em>{timeAgo(activity.createdAt)}</em>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="admin-dashboard-grid two">
        <section className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Pending event approvals</h2>
              <p>Draft events waiting for an administrator decision</p>
            </div>
            <Link href="/admin/events" className="admin-link">
              View all
              <ArrowRight size={14} />
            </Link>
          </div>
          {data.pendingEvents.length === 0 ? (
            <EmptyState
              title="No pending events"
              message="Every submitted event has been reviewed."
            />
          ) : (
            <div className="admin-approval-list">
              {data.pendingEvents.map((event) => (
                <div key={event.id} className="admin-approval-row">
                  <div>
                    <b>{event.title}</b>
                    <small>
                      {humanize(event.category)} &middot;{' '}
                      {event.club?.name ?? 'Independent event'} &middot; submitted{' '}
                      {timeAgo(event.createdAt)}
                    </small>
                  </div>
                  <span className="admin-approval-date">{formatDate(event.startAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Pending club requests</h2>
              <p>New communities waiting to be chartered</p>
            </div>
            <Link href="/admin/clubs" className="admin-link">
              View all
              <ArrowRight size={14} />
            </Link>
          </div>
          {data.pendingClubs.length === 0 ? (
            <EmptyState
              title="No pending clubs"
              message="Every club request has been reviewed."
            />
          ) : (
            <div className="admin-approval-list">
              {data.pendingClubs.map((club) => (
                <div key={club.id} className="admin-approval-row">
                  <div>
                    <b>{club.name}</b>
                    <small>
                      {humanize(club.category)} &middot;{' '}
                      {club.createdBy.firstName} {club.createdBy.lastName} &middot;{' '}
                      {club._count.memberships} members
                    </small>
                  </div>
                  <span className="admin-approval-date">{timeAgo(club.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
