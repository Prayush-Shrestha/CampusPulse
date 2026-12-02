'use client';

import Link from 'next/link';
import {
  Activity,
  CalendarDays,
  RefreshCw,
  Ticket,
  TrendingUp,
  UsersRound,
  Building2,
} from 'lucide-react';
import { BarChart, DonutChart } from '@/components/admin/charts';
import {
  Alert,
  EmptyState,
  LoadingBlock,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import {
  formatMonth,
  formatNumber,
  formatPercent,
  timeAgo,
} from '@/lib/format';
import type { LeaderStatisticsData } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

export default function LeaderStatisticsPage() {
  const { data, loading, error, refresh } =
    useAdminFetch<LeaderStatisticsData>('/leader/statistics');

  if (loading && !data) {
    return <LoadingBlock label="Loading club statistics" />;
  }

  if (error || !data) {
    return (
      <div className="admin-page">
        <Alert>{error ?? 'Statistics could not be loaded.'}</Alert>
        <button type="button" className="admin-btn primary" onClick={refresh}>
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  const { totals } = data;
  const cards = [
    {
      key: 'clubs',
      label: 'Clubs led',
      value: formatNumber(totals.clubs),
      note: 'Leadership assignments',
      icon: Building2,
    },
    {
      key: 'members',
      label: 'Active members',
      value: formatNumber(totals.members),
      note: 'Across your clubs',
      icon: UsersRound,
    },
    {
      key: 'events',
      label: 'Total events',
      value: formatNumber(totals.events),
      note: 'All statuses',
      icon: CalendarDays,
    },
    {
      key: 'registrations',
      label: 'Registrations',
      value: formatNumber(totals.registrations),
      note: 'All-time sign-ups',
      icon: Ticket,
    },
    {
      key: 'attendance',
      label: 'Attendance rate',
      value: formatPercent(totals.attendanceRate),
      note: 'Present or late',
      icon: Activity,
    },
  ];

  const trendData = Object.entries(data.trend).map(([key, value]) => ({
    label: formatMonth(key),
    value,
  }));
  const eventStatusData = Object.entries(data.eventStatus).map(
    ([key, value]) => ({ label: humanize(key), value }),
  );
  const attendanceData = Object.entries(data.attendance).map(([key, value]) => ({
    label: humanize(key),
    value,
  }));
  const attendanceTotal = attendanceData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Statistics</h1>
          <p>
            Engagement and attendance across your clubs. Updated{' '}
            {timeAgo(data.generatedAt)}.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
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
              <h2>Registration trend</h2>
              <p>New event registrations over the last six months.</p>
            </div>
            <span className="ws-mini-icon">
              <TrendingUp size={16} />
            </span>
          </div>
          <BarChart data={trendData} />
        </section>

        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Event status mix</h2>
              <p>How your events are progressing.</p>
            </div>
          </div>
          {eventStatusData.length === 0 ? (
            <EmptyState
              title="No events yet"
              message="Create an event to start building your statistics."
            />
          ) : (
            <DonutChart
              data={eventStatusData}
              centerLabel="Events"
              centerValue={formatNumber(totals.events)}
            />
          )}
        </section>
      </div>

      <div className="ws-two-col">
        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Attendance mix</h2>
              <p>All attendance records for your clubs.</p>
            </div>
          </div>
          {attendanceTotal === 0 ? (
            <EmptyState
              title="No attendance recorded"
              message="Record attendance after an event to see the breakdown."
            />
          ) : (
            <div className="ws-mix-list">
              {attendanceData.map((item) => {
                const percent =
                  attendanceTotal > 0
                    ? (item.value / attendanceTotal) * 100
                    : 0;
                return (
                  <div key={item.label} className="ws-mix-row">
                    <span>{item.label}</span>
                    <div className="ws-mix-bar">
                      <i style={{ width: `${percent}%` }} />
                    </div>
                    <b>{formatNumber(item.value)}</b>
                    <small>{formatPercent(percent)}</small>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="ws-card">
          <div className="ws-card-head">
            <div>
              <h2>Top events</h2>
              <p>Your most popular events by registrations.</p>
            </div>
          </div>
          {data.topEvents.length === 0 ? (
            <EmptyState
              title="No events to rank"
              message="Once students register, your top events will appear here."
            />
          ) : (
            <div className="ws-ranked-list">
              {data.topEvents.map((event, index) => (
                <Link
                  key={event.id}
                  href={`/leader/events/${event.id}`}
                  className="ws-ranked-row"
                >
                  <span className="ws-rank">{index + 1}</span>
                  <div>
                    <b>{event.title}</b>
                    <small>
                      {event.club?.name ?? 'Campus event'} &middot;{' '}
                      {formatNumber(event._count.registrations)} registered
                      {event.capacity
                        ? ` of ${formatNumber(event.capacity)}`
                        : ''}
                    </small>
                  </div>
                  <StatusBadge status={event.status} />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="ws-card">
        <div className="ws-card-head">
          <div>
            <h2>Club breakdown</h2>
            <p>Members, events and registrations per club.</p>
          </div>
        </div>

        {data.clubs.length === 0 ? (
          <EmptyState
            title="No clubs assigned"
            message="Club statistics appear once you are assigned as a club leader."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Club</th>
                  <th>Status</th>
                  <th>Members</th>
                  <th>Events</th>
                  <th>Registrations</th>
                  <th>Attendance records</th>
                </tr>
              </thead>
              <tbody>
                {data.clubs.map((club) => (
                  <tr key={club.id}>
                    <td>
                      <div className="ws-person">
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
                        <div className="table-primary">
                          <b>{club.name}</b>
                          <small>{humanize(club.category)}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={club.status} />
                    </td>
                    <td>{formatNumber(club._count.memberships)}</td>
                    <td>{formatNumber(club.events)}</td>
                    <td>{formatNumber(club.registrations)}</td>
                    <td>{formatNumber(club.attendanceRecords)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
