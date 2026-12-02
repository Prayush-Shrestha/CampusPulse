'use client';

import { RefreshCw, Search, UserCheck, UserMinus, UsersRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  ConfirmDialog,
  EmptyState,
  LoadingBlock,
  Pagination,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError, buildQuery } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/format';
import type { LeaderClub, LeaderMembership } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const statuses = ['PENDING', 'ACTIVE', 'REJECTED', 'LEFT'] as const;

interface MembershipDecision {
  membership: LeaderMembership;
  status: 'ACTIVE' | 'REJECTED' | 'LEFT';
}

export default function LeaderMembershipsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('PENDING');
  const [clubId, setClubId] = useState('');
  const [page, setPage] = useState(1);
  const [decision, setDecision] = useState<MembershipDecision | null>(null);
  const [busy, setBusy] = useState(false);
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
    status,
    clubId,
    page,
    limit: 12,
  });
  const { data, meta, loading, error, refresh } =
    useAdminFetch<LeaderMembership[]>(`/leader/memberships${query}`);
  const { data: clubs } = useAdminFetch<LeaderClub[]>('/leader/clubs');

  const runDecision = async () => {
    if (!decision) return;
    setBusy(true);
    setNotice(null);
    setActionError(null);

    try {
      await api.patch(`/leader/memberships/${decision.membership.id}`, {
        status: decision.status,
      });
      const name = `${decision.membership.user.firstName} ${decision.membership.user.lastName}`;
      setNotice(
        decision.status === 'ACTIVE'
          ? `${name} is now an active member of ${decision.membership.club.name}.`
          : decision.status === 'REJECTED'
            ? `${name}'s membership request was declined.`
            : `${name}'s membership in ${decision.membership.club.name} was ended.`,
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

  const confirmCopy = (action: MembershipDecision) => {
    const name = `${action.membership.user.firstName} ${action.membership.user.lastName}`;
    if (action.status === 'ACTIVE') {
      return `Approve ${name} as a member of ${action.membership.club.name}?`;
    }
    if (action.status === 'REJECTED') {
      return `Decline ${name}'s request to join ${action.membership.club.name}?`;
    }
    return `End ${name}'s membership in ${action.membership.club.name}? They can request to join again later.`;
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Memberships</h1>
          <p>
            Review requests and manage the members of the clubs you lead. Only
            your own clubs are listed.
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
            placeholder="Search by name, email or student ID"
            aria-label="Search memberships"
          />
        </div>
        <div className="admin-filter-group">
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by membership status"
          >
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {humanize(item)}
              </option>
            ))}
          </select>
          <select
            value={clubId}
            onChange={(event) => {
              setClubId(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by club"
          >
            <option value="">All my clubs</option>
            {clubs?.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {actionError ? <Alert>{actionError}</Alert> : null}

      {loading && !data ? (
        <LoadingBlock label="Loading memberships" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : data && data.length === 0 ? (
        <EmptyState
          title="No memberships found"
          message="Membership requests and active members will appear here."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Club</th>
                <th>Role</th>
                <th>Status</th>
                <th>Requested / joined</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((membership) => (
                <tr key={membership.id}>
                  <td>
                    <div className="ws-person">
                      <Avatar
                        firstName={membership.user.firstName}
                        lastName={membership.user.lastName}
                        src={membership.user.avatarUrl}
                        size="sm"
                      />
                      <div className="table-primary">
                        <b>
                          {membership.user.firstName}{' '}
                          {membership.user.lastName}
                        </b>
                        <small>{membership.user.email}</small>
                        <small>
                          {membership.user.studentId ?? 'No student ID'}
                          {membership.user.department
                            ? ` · ${membership.user.department}`
                            : ''}
                          {membership.user.yearLevel
                            ? ` · Year ${membership.user.yearLevel}`
                            : ''}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>{membership.club.name}</td>
                  <td>{humanize(membership.role)}</td>
                  <td>
                    <StatusBadge status={membership.status} />
                  </td>
                  <td>
                    <div className="table-primary">
                      <span>{formatDateTime(membership.createdAt)}</span>
                      {membership.joinedAt ? (
                        <small>Joined {formatDate(membership.joinedAt)}</small>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      {membership.status !== 'ACTIVE' ? (
                        <button
                          type="button"
                          className="admin-btn primary small"
                          onClick={() =>
                            setDecision({ membership, status: 'ACTIVE' })
                          }
                        >
                          <UserCheck size={14} />
                          Approve
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="admin-btn ghost small"
                          onClick={() =>
                            setDecision({ membership, status: 'LEFT' })
                          }
                        >
                          <UserMinus size={14} />
                          End
                        </button>
                      )}
                      {membership.status === 'PENDING' ? (
                        <button
                          type="button"
                          className="admin-btn ghost small"
                          onClick={() =>
                            setDecision({ membership, status: 'REJECTED' })
                          }
                        >
                          <X size={14} />
                          Decline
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
        <UsersRound size={13} /> Membership changes notify the student
        automatically. Only administrators can change club leadership.
      </p>

      <ConfirmDialog
        open={Boolean(decision)}
        title={
          decision?.status === 'ACTIVE'
            ? 'Approve membership'
            : decision?.status === 'REJECTED'
              ? 'Decline membership'
              : 'End membership'
        }
        message={decision ? confirmCopy(decision) : ''}
        confirmLabel={
          decision?.status === 'ACTIVE'
            ? 'Approve'
            : decision?.status === 'REJECTED'
              ? 'Decline'
              : 'End membership'
        }
        danger={decision?.status !== 'ACTIVE'}
        loading={busy}
        onCancel={() => setDecision(null)}
        onConfirm={() => void runDecision()}
      />
    </div>
  );
}
