'use client';

import {
  Eye,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  ConfirmDialog,
  EmptyState,
  Field,
  LoadingBlock,
  Modal,
  Pagination,
  RoleBadge,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError, buildQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import type { UserDetail, UserStatus, UserSummary } from '@/lib/types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

interface StatusTarget {
  user: UserSummary;
  status: UserStatus;
}

interface RoleTarget {
  user: UserSummary;
  role: string;
}

export default function AdminUsersPage() {
  const { user: actor } = useAuth();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<StatusTarget | null>(null);
  const [roleTarget, setRoleTarget] = useState<RoleTarget | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const path = useMemo(
    () =>
      `/admin/users${buildQuery({
        page,
        limit: 10,
        search: debouncedSearch,
        role,
        status,
      })}`,
    [debouncedSearch, page, role, status],
  );

  const { data: users, meta, loading, error, refresh } =
    useAdminFetch<UserSummary[]>(path);
  const detail = useAdminFetch<UserDetail>(
    selectedUserId ? `/admin/users/${selectedUserId}` : null,
  );

  const canManage = (target: UserSummary) =>
    Boolean(
      actor &&
        target.id !== actor.id &&
        target.role !== 'SUPER_ADMIN' &&
        !(actor.role === 'ADMIN' && target.role === 'ADMIN'),
    );

  const canChangeRole = (target: UserSummary) =>
    Boolean(actor?.role === 'SUPER_ADMIN' && canManage(target));

  const openStatusDialog = (target: UserSummary) => {
    setActionError(null);
    setStatusTarget({
      user: target,
      status: target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
  };

  const submitStatus = async () => {
    if (!statusTarget) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await api.patch(`/admin/users/${statusTarget.user.id}/status`, {
        status: statusTarget.status,
      });
      setStatusTarget(null);
      refresh();
      if (selectedUserId === statusTarget.user.id) detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The status change failed.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const submitRole = async () => {
    if (!roleTarget) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await api.patch(`/admin/users/${roleTarget.user.id}/role`, {
        role: roleTarget.role,
      });
      setRoleTarget(null);
      refresh();
      if (selectedUserId === roleTarget.user.id) detail.refresh();
    } catch (cause) {
      setActionError(
        cause instanceof ApiError ? cause.message : 'The role change failed.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>User management</h1>
          <p>
            Search student and staff accounts, review profiles and control access
            to the platform.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn ghost" onClick={refresh}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search by name, email or student ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="admin-filter-group">
            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              <option value="SUPER_ADMIN">Super admin</option>
              <option value="ADMIN">Admin</option>
              <option value="CLUB_ADMIN">Club admin</option>
              <option value="STUDENT">Student</option>
            </select>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        </div>

        {error ? <Alert>{error}</Alert> : null}

        {loading && !users ? (
          <LoadingBlock label="Loading users" />
        ) : users && users.length === 0 ? (
          <EmptyState
            title="No users found"
            message="Try adjusting the search or filters to find an account."
          />
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Academic details</th>
                    <th>Activity</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users?.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="admin-user-cell">
                          <Avatar
                            firstName={user.firstName}
                            lastName={user.lastName}
                            src={user.avatarUrl}
                          />
                          <div>
                            <b>
                              {user.firstName} {user.lastName}
                            </b>
                            <small>{user.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <RoleBadge role={user.role} />
                      </td>
                      <td>
                        <StatusBadge status={user.status} />
                      </td>
                      <td>
                        <div className="admin-cell-stack">
                          <b>{user.studentId ?? 'No student ID'}</b>
                          <small>
                            {user.department ?? 'Not set'}
                            {user.yearLevel ? ` · Year ${user.yearLevel}` : ''}
                          </small>
                        </div>
                      </td>
                      <td>
                        <div className="admin-cell-stack">
                          <b>{formatNumber(user._count.registrations)} registrations</b>
                          <small>Last login {formatDateTime(user.lastLoginAt)}</small>
                        </div>
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => {
                              setActionError(null);
                              setSelectedUserId(user.id);
                            }}
                            title="View profile"
                            aria-label={`View ${user.firstName} ${user.lastName}`}
                          >
                            <Eye size={16} />
                          </button>
                          {canManage(user) ? (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => openStatusDialog(user)}
                              title={
                                user.status === 'ACTIVE'
                                  ? 'Deactivate account'
                                  : 'Activate account'
                              }
                              aria-label={
                                user.status === 'ACTIVE'
                                  ? 'Deactivate account'
                                  : 'Activate account'
                              }
                            >
                              {user.status === 'ACTIVE' ? (
                                <UserX size={16} />
                              ) : (
                                <UserCheck size={16} />
                              )}
                            </button>
                          ) : null}
                          {canChangeRole(user) ? (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => {
                                setActionError(null);
                                setRoleTarget({
                                  user,
                                  role:
                                    user.role === 'STUDENT' ? 'CLUB_ADMIN' : 'STUDENT',
                                });
                              }}
                              title="Change role"
                              aria-label="Change role"
                            >
                              <ShieldCheck size={16} />
                            </button>
                          ) : null}
                        </div>
                      </td>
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
        )}
      </section>

      <Modal
        open={Boolean(selectedUserId)}
        title="User profile"
        description="Account details, club memberships and recent event activity."
        wide
        onClose={() => setSelectedUserId(null)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setSelectedUserId(null)}
            >
              Close
            </button>
            {detail.data && canManage(detail.data) ? (
              <button
                type="button"
                className="admin-btn subtle"
                onClick={() => {
                  setActionError(null);
                  setStatusTarget({
                    user: detail.data!,
                    status: detail.data!.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                  });
                }}
              >
                {detail.data.status === 'ACTIVE' ? (
                  <UserX size={16} />
                ) : (
                  <UserCheck size={16} />
                )}
                {detail.data.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
              </button>
            ) : null}
            {detail.data && canChangeRole(detail.data) ? (
              <button
                type="button"
                className="admin-btn primary"
                onClick={() => {
                  setActionError(null);
                  setRoleTarget({
                    user: detail.data!,
                    role:
                      detail.data!.role === 'STUDENT' ? 'CLUB_ADMIN' : 'STUDENT',
                  });
                }}
              >
                <ShieldCheck size={16} />
                Change role
              </button>
            ) : null}
          </>
        }
      >
        {detail.loading && !detail.data ? (
          <LoadingBlock label="Loading profile" />
        ) : detail.error ? (
          <Alert>{detail.error}</Alert>
        ) : detail.data ? (
          <div className="admin-profile-detail">
            <div className="admin-profile-banner">
              <Avatar
                firstName={detail.data.firstName}
                lastName={detail.data.lastName}
                src={detail.data.avatarUrl}
                size="lg"
              />
              <div>
                <h3>
                  {detail.data.firstName} {detail.data.lastName}
                </h3>
                <p>{detail.data.email}</p>
                <div className="admin-badge-row">
                  <RoleBadge role={detail.data.role} />
                  <StatusBadge status={detail.data.status} />
                </div>
              </div>
            </div>

            {detail.data.bio ? <p className="admin-profile-bio">{detail.data.bio}</p> : null}

            <div className="admin-detail-grid">
              <div>
                <small>Student ID</small>
                <b>{detail.data.studentId ?? '—'}</b>
              </div>
              <div>
                <small>Department</small>
                <b>{detail.data.department ?? '—'}</b>
              </div>
              <div>
                <small>Year level</small>
                <b>{detail.data.yearLevel ?? '—'}</b>
              </div>
              <div>
                <small>Phone</small>
                <b>{detail.data.phone ?? '—'}</b>
              </div>
              <div>
                <small>Joined</small>
                <b>{formatDate(detail.data.createdAt)}</b>
              </div>
              <div>
                <small>Last login</small>
                <b>{formatDateTime(detail.data.lastLoginAt)}</b>
              </div>
            </div>

            <div className="admin-detail-counts">
              <span>
                <b>{detail.data._count.registrations}</b> registrations
              </span>
              <span>
                <b>{detail.data._count.memberships}</b> club memberships
              </span>
              <span>
                <b>{detail.data._count.attendance}</b> attendance records
              </span>
              <span>
                <b>{detail.data._count.createdEvents}</b> events created
              </span>
            </div>

            <div className="admin-detail-columns">
              <div>
                <h4>Club memberships</h4>
                {detail.data.memberships.length === 0 ? (
                  <p className="admin-muted">No club memberships.</p>
                ) : (
                  <ul className="admin-detail-list">
                    {detail.data.memberships.map((membership, index) => (
                      <li key={`${membership.club.id}-${index}`}>
                        <div>
                          <b>{membership.club.name}</b>
                          <small>
                            {humanize(membership.role)} &middot;{' '}
                            {humanize(membership.club.category)}
                          </small>
                        </div>
                        <StatusBadge status={membership.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4>Recent registrations</h4>
                {detail.data.registrations.length === 0 ? (
                  <p className="admin-muted">No event registrations.</p>
                ) : (
                  <ul className="admin-detail-list">
                    {detail.data.registrations.map((registration, index) => (
                      <li key={`${registration.event.id}-${index}`}>
                        <div>
                          <b>{registration.event.title}</b>
                          <small>{formatDate(registration.registeredAt)}</small>
                        </div>
                        <StatusBadge status={registration.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.status === 'ACTIVE' ? 'Activate account?' : 'Deactivate account?'
        }
        confirmLabel={statusTarget?.status === 'ACTIVE' ? 'Activate' : 'Deactivate'}
        danger={statusTarget?.status !== 'ACTIVE'}
        loading={actionLoading}
        onCancel={() => setStatusTarget(null)}
        onConfirm={() => void submitStatus()}
        message={
          statusTarget ? (
            <div>
              <p>
                {statusTarget.status === 'ACTIVE'
                  ? `This will restore access for ${statusTarget.user.firstName} ${statusTarget.user.lastName}.`
                  : `This will prevent ${statusTarget.user.firstName} ${statusTarget.user.lastName} from signing in until the account is reactivated.`}
              </p>
              {actionError ? <Alert>{actionError}</Alert> : null}
            </div>
          ) : null
        }
      />

      <Modal
        open={Boolean(roleTarget)}
        title="Change user role"
        description="Role changes take effect immediately and are recorded in the audit log."
        onClose={() => setRoleTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="admin-btn ghost"
              onClick={() => setRoleTarget(null)}
              disabled={actionLoading}
            >
              Cancel
            </button>
            <button
              type="button"
              className="admin-btn primary"
              onClick={() => void submitRole()}
              disabled={actionLoading}
            >
              Save role
            </button>
          </>
        }
      >
        {roleTarget ? (
          <div className="admin-form">
            <p className="admin-muted">
              Updating <b>{roleTarget.user.firstName} {roleTarget.user.lastName}</b>{' '}
              ({roleTarget.user.email}). Current role:{' '}
              <RoleBadge role={roleTarget.user.role} />
            </p>
            <Field label="New role">
              <select
                value={roleTarget.role}
                onChange={(event) =>
                  setRoleTarget({ ...roleTarget, role: event.target.value })
                }
              >
                <option value="STUDENT">Student</option>
                <option value="CLUB_ADMIN">Club admin</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </Field>
            {actionError ? <Alert>{actionError}</Alert> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
