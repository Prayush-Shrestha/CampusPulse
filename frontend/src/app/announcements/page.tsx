'use client';

import {
  CalendarClock,
  Megaphone,
  Pin,
  RefreshCw,
  Search,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Alert,
  EmptyState,
  LoadingBlock,
  Pagination,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { buildQuery } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { AnnouncementItem } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const priorities = ['URGENT', 'HIGH', 'NORMAL', 'LOW'] as const;

export default function StudentAnnouncementsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = buildQuery({
    search: debouncedSearch,
    priority,
    page,
    limit: 10,
  });
  const { data, meta, loading, error, refresh } =
    useAdminFetch<AnnouncementItem[]>(`/student/announcements${query}`);

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Announcements</h1>
          <p>
            Campus-wide notices and updates from the clubs you belong to, all in
            one feed.
          </p>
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
            placeholder="Search announcements"
            aria-label="Search announcements"
          />
        </div>
        <select
          value={priority}
          onChange={(event) => {
            setPriority(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          {priorities.map((item) => (
            <option key={item} value={item}>
              {humanize(item)}
            </option>
          ))}
        </select>
      </div>

      {loading && !data ? (
        <LoadingBlock label="Loading announcements" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data && data.length === 0 ? (
        <EmptyState
          title="No announcements found"
          message="Campus and club announcements will appear here. Try clearing your filters."
        />
      ) : (
        <div className="ws-announcement-feed">
          {data?.map((announcement) => (
            <article
              key={announcement.id}
              className={`ws-announcement-card${
                announcement.isPinned ? ' pinned' : ''
              }`}
            >
              <div className="ws-announcement-card-head">
                <span className="ws-mini-icon">
                  <Megaphone size={16} />
                </span>
                <div>
                  <div className="ws-announcement-title">
                    <h3>{announcement.title}</h3>
                    {announcement.isPinned ? (
                      <span className="badge violet">
                        <Pin size={11} /> Pinned
                      </span>
                    ) : null}
                    <StatusBadge status={announcement.priority} />
                  </div>
                  <small>
                    {announcement.club
                      ? announcement.club.name
                      : 'CampusPulse'}{' '}
                    &middot; Published {formatDate(announcement.publishedAt)}
                  </small>
                </div>
              </div>

              <p>{announcement.content}</p>

              <div className="ws-announcement-foot">
                <span>
                  <UsersRound size={13} />
                  {humanize(announcement.audience)}
                </span>
                {announcement.event ? (
                  <span>
                    <CalendarClock size={13} />
                    {announcement.event.title}
                  </span>
                ) : null}
                {announcement.expiresAt ? (
                  <span>
                    <CalendarClock size={13} />
                    Expires {formatDate(announcement.expiresAt)}
                  </span>
                ) : null}
                <span className="ws-announcement-author">
                  {announcement.author.firstName}{' '}
                  {announcement.author.lastName}
                </span>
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
    </div>
  );
}
