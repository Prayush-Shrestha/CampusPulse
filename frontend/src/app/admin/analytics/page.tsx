'use client';

import {
  Activity,
  Building2,
  CalendarDays,
  RefreshCw,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { BarChart, DonutChart, LineChart } from '@/components/admin/charts';
import { Alert, LoadingBlock, humanize } from '@/components/admin/ui';
import {
  formatDate,
  formatMonth,
  formatNumber,
  formatPercent,
} from '@/lib/format';
import type { AnalyticsData } from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const monthOptions = [3, 6, 12, 24, 36];

export default function AdminAnalyticsPage() {
  const [months, setMonths] = useState(12);
  const { data, loading, error, refresh } = useAdminFetch<AnalyticsData>(
    `/admin/analytics?months=${months}`,
  );

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Analytics</h1>
          <p>
            Engagement trends calculated directly from users, events, registrations
            and attendance records.
          </p>
        </div>
        <div className="admin-page-actions">
          <label className="admin-inline-select">
            <span>Period</span>
            <select
              value={months}
              onChange={(event) => setMonths(Number(event.target.value))}
            >
              {monthOptions.map((option) => (
                <option key={option} value={option}>
                  Last {option} months
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {error ? <Alert>{error}</Alert> : null}

      {loading && !data ? (
        <LoadingBlock label="Calculating analytics" />
      ) : data ? (
        <>
          <div className="admin-analytics-summary">
            {[
              {
                label: 'Total users',
                value: formatNumber(data.summary.totalUsers),
                icon: Users,
              },
              {
                label: 'Students',
                value: formatNumber(data.summary.totalStudents),
                icon: Users,
              },
              {
                label: 'Clubs',
                value: formatNumber(data.summary.totalClubs),
                icon: Building2,
              },
              {
                label: 'Events',
                value: formatNumber(data.summary.totalEvents),
                icon: CalendarDays,
              },
              {
                label: 'Registrations',
                value: formatNumber(data.summary.totalRegistrations),
                icon: Ticket,
              },
              {
                label: 'Attendance rate',
                value: formatPercent(data.summary.attendanceRate),
                icon: Activity,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="admin-mini-stat">
                  <span>
                    <Icon size={17} />
                  </span>
                  <div>
                    <small>{item.label}</small>
                    <b>{item.value}</b>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="admin-analytics-grid">
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Monthly event creation</h2>
                  <p>Events added to CampusPulse each month</p>
                </div>
              </div>
              <BarChart
                data={data.monthlyEvents.map((row) => ({
                  label: formatMonth(row.month),
                  value: row.count,
                }))}
                color="#2563eb"
              />
            </section>

            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Monthly user registrations</h2>
                  <p>New campus accounts created each month</p>
                </div>
              </div>
              <BarChart
                data={data.monthlyUsers.map((row) => ({
                  label: formatMonth(row.month),
                  value: row.count,
                }))}
                color="#059669"
              />
            </section>

            <section className="admin-panel admin-analytics-wide">
              <div className="admin-panel-head">
                <div>
                  <h2>User growth trend</h2>
                  <p>Cumulative registered users at the end of each month</p>
                </div>
                <span className="admin-tag">
                  <TrendingUp size={14} />
                  {formatNumber(data.userGrowth[data.userGrowth.length - 1]?.total ?? 0)}{' '}
                  total
                </span>
              </div>
              <LineChart
                data={data.userGrowth.map((row) => ({
                  label: formatMonth(row.month),
                  value: row.total,
                }))}
                color="#7c3aed"
              />
            </section>

            <section className="admin-panel admin-analytics-wide">
              <div className="admin-panel-head">
                <div>
                  <h2>Event registration activity</h2>
                  <p>Registrations recorded each month</p>
                </div>
              </div>
              <LineChart
                data={data.monthlyRegistrations.map((row) => ({
                  label: formatMonth(row.month),
                  value: row.count,
                }))}
                color="#2563eb"
              />
            </section>

            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Attendance statistics</h2>
                  <p>Presence across attendance records in this period</p>
                </div>
              </div>
              <DonutChart
                data={['PRESENT', 'LATE', 'EXCUSED', 'ABSENT'].map((status) => ({
                  label: humanize(status),
                  value: data.attendance.counts[status] ?? 0,
                }))}
                centerLabel="attendance"
                centerValue={formatPercent(data.attendance.rate)}
              />
              <div className="admin-inline-stats">
                <div>
                  <small>Records</small>
                  <b>{formatNumber(data.attendance.total)}</b>
                </div>
                <div>
                  <small>Attended</small>
                  <b>{formatNumber(data.attendance.attended)}</b>
                </div>
                <div>
                  <small>Prior attended</small>
                  <b>{formatNumber(data.attendance.priorAttended)}</b>
                </div>
              </div>
            </section>

            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Status mix</h2>
                  <p>Registration and event lifecycle distribution</p>
                </div>
              </div>
              <div className="admin-status-mix">
                <h4>Registrations</h4>
                {data.registrationStatus.length === 0 ? (
                  <p className="admin-muted">No registrations in this period.</p>
                ) : (
                  data.registrationStatus.map((row) => (
                    <div key={row.status} className="admin-mix-row">
                      <span>{humanize(row.status)}</span>
                      <div className="admin-progress">
                        <i
                          style={{
                            width: `${Math.min(
                              100,
                              (row.count /
                                Math.max(
                                  ...data.registrationStatus.map((item) => item.count),
                                  1,
                                )) *
                                100,
                            )}%`,
                          }}
                        />
                      </div>
                      <b>{formatNumber(row.count)}</b>
                    </div>
                  ))
                )}
                <h4>Events</h4>
                {data.eventStatus.length === 0 ? (
                  <p className="admin-muted">No events created in this period.</p>
                ) : (
                  data.eventStatus.map((row) => (
                    <div key={row.status} className="admin-mix-row">
                      <span>{humanize(row.status)}</span>
                      <div className="admin-progress green">
                        <i
                          style={{
                            width: `${Math.min(
                              100,
                              (row.count /
                                Math.max(
                                  ...data.eventStatus.map((item) => item.count),
                                  1,
                                )) *
                                100,
                            )}%`,
                          }}
                        />
                      </div>
                      <b>{formatNumber(row.count)}</b>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="admin-panel admin-analytics-wide">
              <div className="admin-panel-head">
                <div>
                  <h2>Most popular events</h2>
                  <p>Confirmed registrations in the selected period</p>
                </div>
              </div>
              {data.popularEvents.length === 0 ? (
                <p className="admin-muted">No confirmed registrations in this period.</p>
              ) : (
                <div className="admin-ranked-list">
                  {data.popularEvents.map((event, index) => (
                    <div key={event.id} className="admin-ranked-row">
                      <span className="admin-rank">{index + 1}</span>
                      <div className="admin-ranked-copy">
                        <b>{event.title}</b>
                        <small>
                          {humanize(event.category)} &middot;{' '}
                          {event.club?.name ?? 'Independent'} &middot;{' '}
                          {formatDate(event.startAt)}
                        </small>
                      </div>
                      <div className="admin-ranked-bar">
                        <div className="admin-progress">
                          <i
                            style={{
                              width: `${Math.min(
                                100,
                                event.capacityUsed ??
                                  (event.registrations /
                                    Math.max(
                                      ...data.popularEvents.map(
                                        (item) => item.registrations,
                                      ),
                                      1,
                                    )) *
                                    100,
                              )}%`,
                            }}
                          />
                        </div>
                        <small>
                          {formatNumber(event.registrations)} registered
                          {event.capacity ? ` of ${formatNumber(event.capacity)}` : ''}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Most active clubs</h2>
                  <p>Active members and hosted events</p>
                </div>
              </div>
              {data.activeClubs.length === 0 ? (
                <p className="admin-muted">No active clubs.</p>
              ) : (
                <div className="admin-ranked-list compact">
                  {data.activeClubs.map((club, index) => (
                    <div key={club.id} className="admin-ranked-row">
                      <span className="admin-rank">{index + 1}</span>
                      <div className="admin-ranked-copy">
                        <b>{club.name}</b>
                        <small>
                          {humanize(club.category)} &middot; {club.events} events
                        </small>
                      </div>
                      <div className="admin-ranked-bar">
                        <div className="admin-progress green">
                          <i
                            style={{
                              width: `${Math.min(
                                100,
                                (club.activeMembers /
                                  Math.max(
                                    ...data.activeClubs.map(
                                      (item) => item.activeMembers,
                                    ),
                                    1,
                                  )) *
                                  100,
                              )}%`,
                            }}
                          />
                        </div>
                        <small>{club.activeMembers} active members</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
