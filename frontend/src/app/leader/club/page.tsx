'use client';

import Link from 'next/link';
import {
  Activity,
  CalendarDays,
  ImagePlus,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  Save,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Alert,
  Avatar,
  EmptyState,
  Field,
  LoadingBlock,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber, formatPercent } from '@/lib/format';
import type { ClubCategory } from '@/lib/types';
import type { LeaderClub, LeaderClubDetail } from '@/lib/workspace-types';
import { useAdminFetch } from '@/lib/use-admin-fetch';

const categories: ClubCategory[] = [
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

interface ClubFormState {
  description: string;
  category: ClubCategory;
  email: string;
  meetingSchedule: string;
  meetingLocation: string;
  foundedAt: string;
  logoUrl: string;
  coverImageUrl: string;
}

const dateInput = (value: string | null | undefined): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const formFromClub = (club: LeaderClubDetail): ClubFormState => ({
  description: club.description,
  category: club.category,
  email: club.email ?? '',
  meetingSchedule: club.meetingSchedule ?? '',
  meetingLocation: club.meetingLocation ?? '',
  foundedAt: dateInput(club.foundedAt),
  logoUrl: club.logoUrl ?? '',
  coverImageUrl: club.coverImageUrl ?? '',
});

export default function LeaderClubPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<ClubFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'logo' | 'cover' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const {
    data: clubs,
    loading: clubsLoading,
    error: clubsError,
    refresh: refreshClubs,
  } = useAdminFetch<LeaderClub[]>('/leader/clubs');

  useEffect(() => {
    if (!clubs || clubs.length === 0 || selectedId) return;
    const requested =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('club')
        : null;
    const match = requested
      ? clubs.find((club) => club.id === requested)
      : undefined;
    setSelectedId(match?.id ?? clubs[0].id);
  }, [clubs, selectedId]);

  const activeId = selectedId ?? clubs?.[0]?.id ?? null;
  const {
    data: club,
    loading: clubLoading,
    error: clubError,
    refresh: refreshClub,
  } = useAdminFetch<LeaderClubDetail>(
    activeId ? `/leader/clubs/${activeId}` : null,
  );

  useEffect(() => {
    if (club) setForm(formFromClub(club));
  }, [club]);

  const chooseClub = (id: string) => {
    setSelectedId(id);
    setSaveNotice(null);
    setSaveError(null);
    setUploadError(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/leader/club?club=${id}`);
    }
  };

  const update = <K extends keyof ClubFormState>(
    key: K,
    value: ClubFormState[K],
  ) => setForm((current) => (current ? { ...current, [key]: value } : current));

  const upload = async (file: File, target: 'logo' | 'cover') => {
    setUploading(target);
    setUploadError(null);
    setSaveNotice(null);

    try {
      const result = await api.upload<{ url: string }>('/uploads/image', file);
      update(target === 'logo' ? 'logoUrl' : 'coverImageUrl', result.data.url);
    } catch (cause) {
      setUploadError(
        cause instanceof ApiError
          ? cause.message
          : 'The image could not be uploaded.',
      );
    } finally {
      setUploading(null);
      if (logoInput.current) logoInput.current.value = '';
      if (coverInput.current) coverInput.current.value = '';
    }
  };

  const save = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (!club || !form) return;
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);

    try {
      await api.patch(`/leader/clubs/${club.id}`, {
        description: form.description.trim(),
        category: form.category,
        email: form.email.trim() || null,
        meetingSchedule: form.meetingSchedule.trim() || null,
        meetingLocation: form.meetingLocation.trim() || null,
        foundedAt: form.foundedAt
          ? new Date(`${form.foundedAt}T00:00:00`).toISOString()
          : null,
        logoUrl: form.logoUrl.trim() || null,
        coverImageUrl: form.coverImageUrl.trim() || null,
      });
      setSaveNotice('Club settings saved.');
      refreshClub();
      refreshClubs();
    } catch (cause) {
      setSaveError(
        cause instanceof ApiError
          ? cause.message
          : 'The club settings could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (clubsLoading && !clubs) {
    return <LoadingBlock label="Loading your clubs" />;
  }

  if (clubsError) {
    return (
      <div className="admin-page">
        <Alert>{clubsError}</Alert>
      </div>
    );
  }

  if (!clubs || clubs.length === 0) {
    return (
      <div className="admin-page">
        <div className="admin-page-head">
          <div>
            <h1>Club settings</h1>
            <p>Update the public information students see about your clubs.</p>
          </div>
        </div>
        <EmptyState
          title="No clubs assigned"
          message="A campus administrator must assign you as a club leader before you can manage club settings."
        />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Club settings</h1>
          <p>
            Update your club description, meeting details and branding. Club
            names and leadership are managed by campus administrators.
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn ghost"
            onClick={() => {
              refreshClubs();
              refreshClub();
            }}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {clubs.length > 1 ? (
        <div className="ws-club-switcher" role="tablist">
          {clubs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeId === item.id}
              className={`ws-club-switch${activeId === item.id ? ' active' : ''}`}
              onClick={() => chooseClub(item.id)}
            >
              <span
                className="ws-mini-icon"
                style={
                  item.logoUrl
                    ? { backgroundImage: `url("${item.logoUrl}")` }
                    : undefined
                }
              >
                {item.logoUrl ? null : item.name.charAt(0)}
              </span>
              <span>
                <b>{item.name}</b>
                <small>{humanize(item.category)}</small>
              </span>
              <StatusBadge status={item.status} />
            </button>
          ))}
        </div>
      ) : null}

      {clubLoading && !club ? (
        <LoadingBlock label="Loading club settings" />
      ) : clubError || !club || !form ? (
        <Alert>{clubError ?? 'The club could not be loaded.'}</Alert>
      ) : (
        <div className="ws-settings-grid">
          <div className="ws-settings-main">
            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>{club.name}</h2>
                  <p>Public club profile and meeting information.</p>
                </div>
                <StatusBadge status={club.status} />
              </div>

              {club.status === 'REJECTED' && club.rejectionReason ? (
                <Alert>
                  <b>Administrator feedback:</b> {club.rejectionReason}
                </Alert>
              ) : null}
              {saveNotice ? <Alert tone="success">{saveNotice}</Alert> : null}
              {saveError ? <Alert>{saveError}</Alert> : null}
              {uploadError ? <Alert>{uploadError}</Alert> : null}

              <form className="admin-form" onSubmit={save}>
                <Field
                  label="Description"
                  hint="At least 20 characters. This appears on the student club directory."
                >
                  <textarea
                    rows={5}
                    value={form.description}
                    onChange={(event) =>
                      update('description', event.target.value)
                    }
                    required
                    minLength={20}
                    maxLength={5000}
                  />
                </Field>

                <div className="admin-form-grid">
                  <Field label="Category">
                    <select
                      value={form.category}
                      onChange={(event) =>
                        update('category', event.target.value as ClubCategory)
                      }
                    >
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {humanize(category)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Contact email">
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) => update('email', event.target.value)}
                      placeholder="club@campuspulse.local"
                      maxLength={255}
                    />
                  </Field>
                </div>

                <div className="admin-form-grid">
                  <Field label="Meeting schedule">
                    <input
                      value={form.meetingSchedule}
                      onChange={(event) =>
                        update('meetingSchedule', event.target.value)
                      }
                      placeholder="e.g. Wednesdays at 17:00"
                      maxLength={200}
                    />
                  </Field>
                  <Field label="Meeting location">
                    <input
                      value={form.meetingLocation}
                      onChange={(event) =>
                        update('meetingLocation', event.target.value)
                      }
                      placeholder="e.g. Innovation Hub Room 4"
                      maxLength={200}
                    />
                  </Field>
                </div>

                <div className="admin-form-grid">
                  <Field label="Founded">
                    <input
                      type="date"
                      value={form.foundedAt}
                      onChange={(event) =>
                        update('foundedAt', event.target.value)
                      }
                    />
                  </Field>
                  <Field label="Club slug">
                    <input value={club.slug} readOnly disabled />
                  </Field>
                </div>

                <div className="admin-form-grid">
                  <Field label="Logo">
                    <div className="ws-upload-row">
                      <span
                        className="ws-upload-preview square"
                        style={
                          form.logoUrl
                            ? { backgroundImage: `url("${form.logoUrl}")` }
                            : undefined
                        }
                      >
                        {form.logoUrl ? null : <ImagePlus size={18} />}
                      </span>
                      <button
                        type="button"
                        className="admin-btn ghost small"
                        onClick={() => logoInput.current?.click()}
                        disabled={uploading !== null}
                      >
                        {uploading === 'logo' ? (
                          <Loader2 size={14} className="spin" />
                        ) : (
                          <ImagePlus size={14} />
                        )}
                        {uploading === 'logo' ? 'Uploading...' : 'Upload logo'}
                      </button>
                      {form.logoUrl ? (
                        <button
                          type="button"
                          className="admin-btn ghost small"
                          onClick={() => update('logoUrl', '')}
                        >
                          Remove
                        </button>
                      ) : null}
                      <input
                        ref={logoInput}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        hidden
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void upload(file, 'logo');
                        }}
                      />
                    </div>
                  </Field>

                  <Field label="Cover image">
                    <div className="ws-upload-row">
                      <span
                        className="ws-upload-preview"
                        style={
                          form.coverImageUrl
                            ? {
                                backgroundImage: `url("${form.coverImageUrl}")`,
                              }
                            : undefined
                        }
                      >
                        {form.coverImageUrl ? null : <CalendarDays size={18} />}
                      </span>
                      <button
                        type="button"
                        className="admin-btn ghost small"
                        onClick={() => coverInput.current?.click()}
                        disabled={uploading !== null}
                      >
                        {uploading === 'cover' ? (
                          <Loader2 size={14} className="spin" />
                        ) : (
                          <ImagePlus size={14} />
                        )}
                        {uploading === 'cover'
                          ? 'Uploading...'
                          : 'Upload cover'}
                      </button>
                      {form.coverImageUrl ? (
                        <button
                          type="button"
                          className="admin-btn ghost small"
                          onClick={() => update('coverImageUrl', '')}
                        >
                          Remove
                        </button>
                      ) : null}
                      <input
                        ref={coverInput}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        hidden
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void upload(file, 'cover');
                        }}
                      />
                    </div>
                  </Field>
                </div>

                <div className="admin-form-actions">
                  <button
                    type="submit"
                    className="admin-btn primary"
                    disabled={saving || uploading !== null}
                  >
                    {saving ? (
                      <Loader2 size={16} className="spin" />
                    ) : (
                      <Save size={16} />
                    )}
                    {saving ? 'Saving...' : 'Save club settings'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <aside className="ws-settings-side">
            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>At a glance</h2>
                  <p>Club totals and contact.</p>
                </div>
              </div>

              <div className="ws-count-list">
                <div className="ws-count-row">
                  <span>
                    <UsersRound size={14} /> Active members
                  </span>
                  <b>{formatNumber(club._count.memberships)}</b>
                </div>
                <div className="ws-count-row">
                  <span>
                    <CalendarDays size={14} /> Events
                  </span>
                  <b>{formatNumber(club._count.events)}</b>
                </div>
                <div className="ws-count-row">
                  <span>
                    <Activity size={14} /> Attendance rate
                  </span>
                  <b>{formatPercent(club.attendance.rate)}</b>
                </div>
              </div>

              {club.email ? (
                <p className="ws-detail-note">
                  <Mail size={14} />
                  <a href={`mailto:${club.email}`}>{club.email}</a>
                </p>
              ) : null}
              {club.meetingLocation ? (
                <p className="ws-detail-note">
                  <MapPin size={14} />
                  {club.meetingLocation}
                </p>
              ) : null}
              <p className="ws-detail-note">
                <ShieldCheck size={14} />
                Founded {formatDate(club.foundedAt)}
              </p>
            </section>

            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>Members</h2>
                  <p>Active members and pending requests.</p>
                </div>
                <Link href="/leader/memberships" className="admin-btn ghost small">
                  Manage
                </Link>
              </div>

              {club.memberships.length === 0 ? (
                <EmptyState
                  title="No members yet"
                  message="Approved members will appear here."
                />
              ) : (
                <div className="ws-member-list">
                  {club.memberships.map((membership) => (
                    <div key={membership.id} className="ws-member-row">
                      <Avatar
                        firstName={membership.user.firstName}
                        lastName={membership.user.lastName}
                        src={membership.user.avatarUrl}
                        size="sm"
                      />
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
                      <StatusBadge status={membership.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="ws-card">
              <div className="ws-card-head">
                <div>
                  <h2>Recent events</h2>
                  <p>The latest events for this club.</p>
                </div>
                <Link href="/leader/events" className="admin-btn ghost small">
                  All events
                </Link>
              </div>

              {club.recentEvents.length === 0 ? (
                <EmptyState
                  title="No events yet"
                  message="Create an event for this club from the events page."
                />
              ) : (
                <div className="ws-event-list">
                  {club.recentEvents.map((event) => (
                    <Link
                      key={event.id}
                      href={`/leader/events/${event.id}`}
                      className="ws-event-row"
                    >
                      <span className="ws-mini-icon">
                        <CalendarDays size={15} />
                      </span>
                      <div className="ws-event-copy">
                        <b>{event.title}</b>
                        <small>
                          {formatDateTime(event.startAt)} &middot;{' '}
                          {event._count.registrations} registered
                        </small>
                      </div>
                      <StatusBadge status={event.status} />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
