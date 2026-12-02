'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  UsersRound,
  X,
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
import { useAuth } from '@/lib/auth-context';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import type { StudentClub, StudentClubDetail } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const categories = [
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
] as const;

type MembershipAction = 'join' | 'leave';

export default function StudentClubsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<StudentClubDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [action, setAction] = useState<MembershipAction | null>(null);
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
    page,
    limit: 12,
  });
  const { data, meta, loading, error, refresh } = useAdminFetch<StudentClub[]>(
    `/student/clubs${query}`,
  );

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      const result = await api.get<StudentClubDetail>(`/student/clubs/${id}`);
      setDetail(result.data);
    } catch (cause) {
      setDetailError(
        cause instanceof ApiError
          ? cause.message
          : 'Club details could not be loaded.',
      );
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('club');
    if (id) void loadDetail(id);
  }, []);

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    if (
      typeof window !== 'undefined' &&
      window.location.search.includes('club=')
    ) {
      window.history.replaceState(null, '', '/clubs');
    }
  };

  const runAction = async () => {
    if (!action || !detail) return;
    setActionBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      if (action === 'join') {
        await api.post(`/student/clubs/${detail.id}/membership`);
        setNotice(`Your request to join ${detail.name} was submitted.`);
      } else {
        await api.delete(`/student/clubs/${detail.id}/membership`);
        setNotice(`Your membership in ${detail.name} was updated.`);
      }

      refresh();
      await loadDetail(detail.id);
      setAction(null);
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? cause.message
          : 'The membership action could not be completed.',
      );
      setAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const leadsClub =
    Boolean(user && detail?.admin?.id === user.id) ||
    (user?.role === 'CLUB_ADMIN' && detail?.admin?.id === user.id);

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Clubs</h1>
          <p>
            Explore active campus clubs, meet their leadership and request to
            join the communities that match your interests.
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
            placeholder="Search clubs by name, description or email"
            aria-label="Search clubs"
          />
        </div>
        <select
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by club category"
        >
          <option value="">All categories</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {humanize(item)}
            </option>
          ))}
        </select>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading clubs" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data && data.length === 0 ? (
        <EmptyState
          title="No clubs found"
          message="Try a different search term or category filter."
        />
      ) : (
        <div className="ws-club-grid">
          {data?.map((club) => (
            <article key={club.id} className="ws-club-card">
              <div
                className="ws-club-banner"
                style={
                  club.coverImageUrl
                    ? { backgroundImage: `url("${club.coverImageUrl}")` }
                    : undefined
                }
              >
                <span
                  className="ws-club-logo"
                  style={
                    club.logoUrl
                      ? { backgroundImage: `url("${club.logoUrl}")` }
                      : undefined
                  }
                >
                  {club.logoUrl
                    ? null
                    : `${club.name.charAt(0)}${club.name
                        .split(' ')
                        .slice(1, 2)
                        .map((word) => word.charAt(0))
                        .join('')}`}
                </span>
                {club.myMembership ? (
                  <StatusBadge status={club.myMembership.status} />
                ) : null}
              </div>

              <div className="ws-club-body">
                <span className="badge blue">{humanize(club.category)}</span>
                <h3>{club.name}</h3>
                <p className="ws-card-desc">{club.description}</p>

                <div className="ws-club-meta">
                  <span>
                    <UsersRound size={14} />
                    {formatNumber(club._count.memberships)} members
                  </span>
                  <span>
                    <CalendarDays size={14} />
                    {formatNumber(club._count.events)} events
                  </span>
                  {club.meetingSchedule ? (
                    <span>
                      <Clock size={14} />
                      {club.meetingSchedule}
                    </span>
                  ) : null}
                  {club.meetingLocation ? (
                    <span>
                      <MapPin size={14} />
                      {club.meetingLocation}
                    </span>
                  ) : null}
                </div>

                <div className="ws-event-foot">
                  <span className="ws-club-lead">
                    <ShieldCheck size={14} />
                    {club.admin
                      ? `${club.admin.firstName} ${club.admin.lastName}`
                      : 'CampusPulse'}
                  </span>
                  <button
                    type="button"
                    className="admin-btn ghost small"
                    onClick={() => void loadDetail(club.id)}
                  >
                    View club
                    <ArrowRight size={14} />
                  </button>
                </div>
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
        title={detail?.name ?? 'Club details'}
        description={
          detail
            ? `${humanize(detail.category)} club · ${
                detail.admin
                  ? `Led by ${detail.admin.firstName} ${detail.admin.lastName}`
                  : 'CampusPulse'
              }`
            : undefined
        }
        onClose={closeDetail}
        wide
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={closeDetail}
            >
              Close
            </button>
            {detail && leadsClub ? (
              <Link href="/leader/club" className="admin-btn primary">
                Manage your club
                <ArrowRight size={16} />
              </Link>
            ) : null}
            {detail && !leadsClub && detail.myMembership?.status === 'ACTIVE' ? (
              <button
                type="button"
                className="admin-btn danger"
                onClick={() => setAction('leave')}
              >
                <X size={16} />
                Leave club
              </button>
            ) : null}
            {detail && !leadsClub && detail.myMembership?.status === 'PENDING' ? (
              <button
                type="button"
                className="admin-btn danger"
                onClick={() => setAction('leave')}
              >
                <X size={16} />
                Withdraw request
              </button>
            ) : null}
            {detail && !leadsClub && !detail.myMembership ? (
              <button
                type="button"
                className="admin-btn primary"
                onClick={() => setAction('join')}
              >
                <UserPlus size={16} />
                Request to join
              </button>
            ) : null}
            {detail &&
            !leadsClub &&
            detail.myMembership &&
            ['LEFT', 'REJECTED'].includes(detail.myMembership.status) ? (
              <button
                type="button"
                className="admin-btn primary"
                onClick={() => setAction('join')}
              >
                <UserPlus size={16} />
                Request to join
              </button>
            ) : null}
          </>
        }
      >
        {detailLoading ? (
          <LoadingBlock label="Loading club" />
        ) : detailError ? (
          <Alert>{detailError}</Alert>
        ) : detail ? (
          <div className="ws-detail">
            <div className="ws-detail-badges">
              <StatusBadge status={detail.status} />
              <span className="badge blue">{humanize(detail.category)}</span>
              {detail.myMembership ? (
                <StatusBadge status={detail.myMembership.status} />
              ) : null}
              {detail.myMembership?.role &&
              detail.myMembership.role !== 'MEMBER' ? (
                <span className="badge violet">
                  {humanize(detail.myMembership.role)}
                </span>
              ) : null}
            </div>

            <p className="ws-detail-description">{detail.description}</p>

            <div className="ws-detail-grid">
              <div>
                <small>Members</small>
                <b>{formatNumber(detail._count.memberships)}</b>
              </div>
              <div>
                <small>Events</small>
                <b>{formatNumber(detail._count.events)}</b>
              </div>
              <div>
                <small>Meets</small>
                <b>{detail.meetingSchedule ?? 'Not scheduled'}</b>
              </div>
              <div>
                <small>Meeting location</small>
                <b>{detail.meetingLocation ?? 'Not set'}</b>
              </div>
              <div>
                <small>Founded</small>
                <b>{formatDate(detail.foundedAt)}</b>
              </div>
              <div>
                <small>Contact</small>
                <b>{detail.email ?? 'Not provided'}</b>
              </div>
            </div>

            {detail.email ? (
              <p className="ws-detail-note">
                <Mail size={15} />
                <a href={`mailto:${detail.email}`}>{detail.email}</a>
              </p>
            ) : null}

            <section className="ws-detail-section">
              <div className="ws-detail-section-head">
                <h3>Club leadership &amp; members</h3>
                <span>{detail.memberships.length} active</span>
              </div>
              {detail.memberships.length === 0 ? (
                <p className="ws-muted-note">No active members yet.</p>
              ) : (
                <div className="ws-member-grid">
                  {detail.memberships.map((membership) => (
                    <div key={membership.id} className="ws-member">
                      <span className="ws-mini-icon">
                        {membership.user.firstName.charAt(0)}
                        {membership.user.lastName.charAt(0)}
                      </span>
                      <div>
                        <b>
                          {membership.user.firstName}{' '}
                          {membership.user.lastName}
                        </b>
                        <small>
                          {humanize(membership.role)}
                          {membership.user.department
                            ? ` · ${membership.user.department}`
                            : ''}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="ws-detail-section">
              <div className="ws-detail-section-head">
                <h3>Upcoming club events</h3>
                <span>{detail.events.length} listed</span>
              </div>
              {detail.events.length === 0 ? (
                <p className="ws-muted-note">
                  This club has no public events yet.
                </p>
              ) : (
                <div className="ws-event-list">
                  {detail.events.map((event) => (
                    <Link
                      key={event.id}
                      href={`/events?event=${event.id}`}
                      className="ws-event-row"
                      onClick={closeDetail}
                    >
                      <span className="admin-date-chip">
                        <b>{new Date(event.startAt).getDate()}</b>
                        <small>
                          {new Intl.DateTimeFormat('en-GB', {
                            month: 'short',
                          }).format(new Date(event.startAt))}
                        </small>
                      </span>
                      <div className="ws-event-copy">
                        <b>{event.title}</b>
                        <small>
                          {formatDateTime(event.startAt)} &middot;{' '}
                          {event.location}
                        </small>
                      </div>
                      <StatusBadge status={event.status} />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(action)}
        title={
          action === 'join'
            ? 'Request to join club'
            : detail?.myMembership?.status === 'PENDING'
              ? 'Withdraw membership request'
              : 'Leave club'
        }
        message={
          action === 'join'
            ? `Send a membership request to ${detail?.name ?? 'this club'}? A club leader will review it.`
            : detail?.myMembership?.status === 'PENDING'
              ? `Withdraw your pending request to join ${detail?.name ?? 'this club'}?`
              : `Leave ${detail?.name ?? 'this club'}? You can request to join again later.`
        }
        confirmLabel={
          action === 'join'
            ? 'Send request'
            : detail?.myMembership?.status === 'PENDING'
              ? 'Withdraw request'
              : 'Leave club'
        }
        danger={action === 'leave'}
        loading={actionBusy}
        onCancel={() => setAction(null)}
        onConfirm={() => void runAction()}
      />
    </div>
  );
}
