'use client';

import { Download, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  EmptyState,
  LoadingBlock,
  Pagination,
  RoleBadge,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError, buildQuery } from '@/lib/api';
import {
  downloadBlob,
  formatDateTime,
  formatNumber,
  toDateInput,
} from '@/lib/format';
import type { ReportColumn, ReportData } from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

type ReportType = 'events' | 'users' | 'clubs' | 'attendance' | 'registrations';

const reportTypes: Array<{ value: ReportType; label: string; description: string }> = [
  {
    value: 'events',
    label: 'Events',
    description: 'Event catalogue, status, capacity and registration counts.',
  },
  {
    value: 'users',
    label: 'Users',
    description: 'Registered accounts, roles, departments and last sign-in.',
  },
  {
    value: 'clubs',
    label: 'Clubs',
    description: 'Club directory, leadership, membership and event totals.',
  },
  {
    value: 'attendance',
    label: 'Attendance',
    description: 'Attendance records by event, student and presence status.',
  },
  {
    value: 'registrations',
    label: 'Registrations',
    description: 'Event sign-ups, confirmation state and cancellation details.',
  },
];

const eventCategories = [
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

const clubCategories = [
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

const statusOptions: Record<ReportType, string[]> = {
  events: ['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED', 'REJECTED'],
  users: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
  clubs: ['PENDING', 'ACTIVE', 'INACTIVE', 'ARCHIVED', 'REJECTED'],
  attendance: ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'],
  registrations: ['PENDING', 'CONFIRMED', 'WAITLISTED', 'CANCELLED', 'REJECTED'],
};

const categoryOptions: Record<ReportType, string[]> = {
  events: eventCategories,
  users: ['SUPER_ADMIN', 'ADMIN', 'CLUB_ADMIN', 'STUDENT'],
  clubs: clubCategories,
  attendance: eventCategories,
  registrations: eventCategories,
};

const categoryLabel: Record<ReportType, string> = {
  events: 'Category',
  users: 'Role',
  clubs: 'Category',
  attendance: 'Event category',
  registrations: 'Event category',
};

const renderCell = (column: ReportColumn, value: unknown) => {
  if (value === null || value === undefined || value === '') {
    return <span className="admin-muted">&mdash;</span>;
  }

  if (column.key === 'status') {
    return <StatusBadge status={String(value)} />;
  }

  if (column.key === 'role') {
    return <RoleBadge role={String(value)} />;
  }

  if (column.key.endsWith('At')) {
    return formatDateTime(String(value));
  }

  if (typeof value === 'number') {
    return formatNumber(value);
  }

  return String(value);
};

export default function AdminReportsPage() {
  const [type, setType] = useState<ReportType>('events');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch,
      from,
      to,
      category,
      status,
    }),
    [category, debouncedSearch, from, status, to],
  );

  const path = useMemo(
    () =>
      `/admin/reports/${type}${buildQuery({
        page,
        limit: 10,
        ...filters,
      })}`,
    [filters, page, type],
  );

  const { data, meta, loading, error, refresh } = useAdminFetch<ReportData>(path);
  const activeType = reportTypes.find((item) => item.value === type);

  const changeType = (next: ReportType) => {
    setType(next);
    setCategory('');
    setStatus('');
    setPage(1);
    setExportError(null);
  };

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setFrom('');
    setTo('');
    setCategory('');
    setStatus('');
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const query = buildQuery({ ...filters, format: 'csv' });
      const blob = await api.download(`/admin/reports/${type}${query}`);
      downloadBlob(blob, `${type}-report-${toDateInput(new Date())}.csv`);
    } catch (cause) {
      setExportError(
        cause instanceof ApiError ? cause.message : 'The CSV export failed.',
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Reports</h1>
          <p>
            Build filtered operational reports from live records and export the
            results as CSV.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            type="button"
            className="admin-btn primary"
            onClick={() => void exportCsv()}
            disabled={exporting}
          >
            <Download size={16} />
            {exporting ? 'Preparing CSV...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {exportError ? <Alert>{exportError}</Alert> : null}

      <div className="admin-report-tabs" role="tablist" aria-label="Report type">
        {reportTypes.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={type === item.value}
            className={type === item.value ? 'active' : ''}
            onClick={() => changeType(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2>{activeType?.label} report</h2>
            <p>{activeType?.description}</p>
          </div>
          {meta ? (
            <span className="admin-tag">{formatNumber(meta.total)} records</span>
          ) : null}
        </div>

        <div className="admin-report-filters">
          <label className="admin-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search this report..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="admin-compact-field">
            <span>{categoryLabel[type]}</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              {categoryOptions[type].map((option) => (
                <option key={option} value={option}>
                  {humanize(option)}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-compact-field">
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              {statusOptions[type].map((option) => (
                <option key={option} value={option}>
                  {humanize(option)}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-compact-field">
            <span>From</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="admin-compact-field">
            <span>To</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <button type="button" className="admin-btn ghost admin-clear-btn" onClick={clearFilters}>
            Clear
          </button>
        </div>

        {error ? <Alert>{error}</Alert> : null}

        {loading && !data ? (
          <LoadingBlock label="Generating report" />
        ) : data && data.rows.length === 0 ? (
          <EmptyState
            title="No records found"
            message="Try widening the date range or removing filters."
          />
        ) : data ? (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    {data.columns.map((column) => (
                      <th key={column.key}>{column.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, index) => (
                    <tr key={`${type}-${String(row.id ?? index)}`}>
                      {data.columns.map((column) => (
                        <td key={column.key}>{renderCell(column, row[column.key])}</td>
                      ))}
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
        ) : null}
      </section>

      <p className="admin-report-note">
        CSV exports include every record matching the current filters, not only the
        visible page. Dates are exported from the underlying database values.
      </p>
    </div>
  );
}
