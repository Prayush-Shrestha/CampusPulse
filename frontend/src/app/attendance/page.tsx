'use client';

import Link from 'next/link';
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import {
  Alert,
  EmptyState,
  LoadingBlock,
  Pagination,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { buildQuery } from '@/lib/api';
import {
  formatDateTime,
  formatNumber,
  formatPercent,
} from '@/lib/format';
import type { StudentAttendanceData } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

export default function StudentAttendancePage() {
  const [page, setPage] = useState(1);
  const query = buildQuery({ page, limit: 12 });
  const { data, meta, loading, error, refresh } =
    useAdminFetch<StudentAttendanceData>(`/student/attendance${query}`);

  if (loading && !data) {
    return <LoadingBlock label="Loading your attendance" />;
  }

  if (error || !data) {
    return (
      <div className="admin-page">
        <Alert>{error ?? 'Your attendance could not be loaded.'}</Alert>
        <button type="button" className="admin-btn primary" onClick={refresh}>
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  const { summary } = data;
  const counts = summary.counts;
  const cards = [
    {
      key: 'rate',
      label: 'Attendance rate',
      value: formatPercent(summary.rate),
      note: 'Present or late',
      icon: Activity,
    },
    {
      key: 'attended',
      label: 'Sessions attended',
      value: formatNumber(summary.attended),
      note: `of ${formatNumber(summary.total)} recorded`,
      icon: CheckCircle2,
    },
    {
      key: 'absent',
      label: 'Absent',
      value: formatNumber(counts.ABSENT ?? 0),
      note: 'Marked by organisers',
      icon: Clock,
    },
    {
      key: 'excused',
      label: 'Excused',
      value: formatNumber(counts.EXCUSED ?? 0),
      note: 'Approved absences',
      icon: UsersRound,
    },
  ];

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>My attendance</h1>
          <p>
            Your attendance history across campus events, recorded by club
            leaders and event organisers.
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

      {summary.total > 0 ? (
        <div className="ws-attendance-mix">
          {Object.entries(counts).map(([status, count]) => (
            <span key={status}>
              <StatusBadge status={status} />
              <b>{formatNumber(count)}</b>
            </span>
          ))}
        </div>
      ) : null}

      {data.items.length === 0 ? (
        <EmptyState
          title="No attendance records yet"
          message="Once you attend an event and an organiser records attendance, your history will appear here."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Date</th>
                <th>Status</th>
                <th>Checked in</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((record) => (
                <tr key={record.id}>
                  <td>
                    <div className="table-primary">
                      <Link
                        href={`/events?event=${record.event.id}`}
                        className="ws-title-link"
                      >
                        {record.event.title}
                      </Link>
                      <small>
                        {humanize(record.event.category)}
                        {record.event.club ? ` · ${record.event.club.name}` : ''}
                      </small>
                    </div>
                  </td>
                  <td>
                    <div className="table-primary">
                      <span>{formatDateTime(record.event.startAt)}</span>
                      <small>
                        <MapPin size={12} /> {record.event.location}
                      </small>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={record.status} />
                  </td>
                  <td>{formatDateTime(record.checkedInAt)}</td>
                  <td>{record.notes ?? '—'}</td>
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

      <p className="ws-muted-note">
        <CalendarDays size={13} /> Attendance is recorded by event organisers.
        Contact the organising club if a record looks incorrect.
      </p>
    </div>
  );
}
