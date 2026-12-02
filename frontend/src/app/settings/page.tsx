'use client';

import {
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Alert,
  Avatar,
  Field,
  RoleBadge,
  StatusBadge,
  humanize,
} from '@/components/admin/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDate, formatDateTime } from '@/lib/format';
import type { AuthUser } from '@/lib/types';

const years = [1, 2, 3, 4, 5, 6];

interface ProfileForm {
  firstName: string;
  lastName: string;
  studentId: string;
  department: string;
  yearLevel: string;
  phone: string;
  bio: string;
  avatarUrl: string;
}

const profileFromUser = (user: AuthUser): ProfileForm => ({
  firstName: user.firstName,
  lastName: user.lastName,
  studentId: user.studentId ?? '',
  department: user.department ?? '',
  yearLevel: user.yearLevel ? String(user.yearLevel) : '',
  phone: user.phone ?? '',
  bio: user.bio ?? '',
  avatarUrl: user.avatarUrl ?? '',
});

export default function StudentSettingsPage() {
  const { user, refresh } = useAuth();
  const [form, setForm] = useState<ProfileForm>(() =>
    user
      ? profileFromUser(user)
      : {
          firstName: '',
          lastName: '',
          studentId: '',
          department: '',
          yearLevel: '',
          phone: '',
          bio: '',
          avatarUrl: '',
        },
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  useEffect(() => {
    if (user) setForm(profileFromUser(user));
  }, [user]);

  const update = (key: keyof ProfileForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleAvatarUpload = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    setProfileNotice(null);

    try {
      const result = await api.upload<{ url: string; storage: string }>(
        '/uploads/image',
        file,
      );
      update('avatarUrl', result.data.url);
      setProfileNotice('Image uploaded. Save your profile to apply it.');
    } catch (cause) {
      setUploadError(
        cause instanceof ApiError
          ? cause.message
          : 'The image could not be uploaded.',
      );
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    setProfileNotice(null);

    try {
      await api.patch<{ user: AuthUser }>('/auth/me', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        studentId: form.studentId.trim() || null,
        department: form.department.trim() || null,
        yearLevel: form.yearLevel ? Number(form.yearLevel) : null,
        phone: form.phone.trim() || null,
        bio: form.bio.trim() || null,
        avatarUrl: form.avatarUrl.trim() || null,
      });
      await refresh();
      setProfileNotice('Your profile has been updated.');
    } catch (cause) {
      setProfileError(
        cause instanceof ApiError
          ? cause.message
          : 'Your profile could not be saved.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);

    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('The two new passwords do not match.');
      return;
    }

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,72}$/.test(passwords.newPassword)) {
      setPasswordError(
        'Use 8 to 72 characters with at least one lowercase letter, one uppercase letter and one number.',
      );
      return;
    }

    setSavingPassword(true);

    try {
      await api.post('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setPasswordNotice(
        'Your password was changed and your session was refreshed.',
      );
      await refresh();
    } catch (cause) {
      setPasswordError(
        cause instanceof ApiError
          ? cause.message
          : 'Your password could not be changed.',
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (!user) {
    return (
      <div className="admin-page">
        <Alert>Your profile is not available. Please sign in again.</Alert>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1>Profile settings</h1>
          <p>
            Keep your student details up to date, choose a profile photo and
            manage your account password.
          </p>
        </div>
      </div>

      <div className="ws-settings-grid">
        <aside className="ws-card ws-profile-card">
          <div className="ws-profile-banner" />
          <div className="ws-profile-avatar">
            <Avatar
              firstName={user.firstName}
              lastName={user.lastName}
              src={form.avatarUrl || user.avatarUrl}
              size="lg"
            />
            <button
              type="button"
              className="admin-btn ghost small"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <Camera size={14} />
              )}
              {uploading ? 'Uploading...' : 'Change photo'}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleAvatarUpload(file);
              }}
            />
          </div>

          <div className="ws-profile-copy">
            <h2>
              {user.firstName} {user.lastName}
            </h2>
            <p>{user.email}</p>
            <div className="ws-profile-badges">
              <RoleBadge role={user.role} />
              <StatusBadge status={user.status} />
            </div>
          </div>

          <div className="ws-profile-meta">
            <span>
              <Mail size={14} />
              <b>{user.email}</b>
            </span>
            <span>
              <ShieldCheck size={14} />
              <b>{humanize(user.role)}</b>
            </span>
            {user.studentId ? (
              <span>
                <UserRound size={14} />
                <b>{user.studentId}</b>
              </span>
            ) : null}
            {user.lastLoginAt ? (
              <span>
                <CheckCircle2 size={14} />
                Last sign-in {formatDateTime(user.lastLoginAt)}
              </span>
            ) : null}
            {user.createdAt ? (
              <span>
                <UserRound size={14} />
                Joined {formatDate(user.createdAt)}
              </span>
            ) : null}
          </div>

          {uploadError ? <Alert>{uploadError}</Alert> : null}

          {form.avatarUrl ? (
            <button
              type="button"
              className="admin-btn ghost small"
              onClick={() => {
                update('avatarUrl', '');
                setProfileNotice('Photo cleared. Save your profile to apply it.');
              }}
            >
              <Trash2 size={14} />
              Remove photo
            </button>
          ) : null}

          <p className="ws-muted-note">
            JPEG, PNG, WEBP or GIF up to 5 MB. Images are stored securely with
            Cloudinary when configured, otherwise locally for development.
          </p>
        </aside>

        <div className="ws-settings-main">
          <section className="ws-card">
            <div className="ws-card-head">
              <div>
                <h2>Student details</h2>
                <p>This information helps clubs recognise you.</p>
              </div>
            </div>

            {profileNotice ? <Alert tone="success">{profileNotice}</Alert> : null}
            {profileError ? <Alert>{profileError}</Alert> : null}

            <form className="admin-form" onSubmit={saveProfile}>
              <div className="admin-form-grid">
                <Field label="First name">
                  <input
                    value={form.firstName}
                    onChange={(event) => update('firstName', event.target.value)}
                    required
                    maxLength={100}
                  />
                </Field>
                <Field label="Last name">
                  <input
                    value={form.lastName}
                    onChange={(event) => update('lastName', event.target.value)}
                    required
                    maxLength={100}
                  />
                </Field>
              </div>

              <div className="admin-form-grid">
                <Field label="Student ID" hint="Optional, shown to club leaders.">
                  <input
                    value={form.studentId}
                    onChange={(event) => update('studentId', event.target.value)}
                    maxLength={50}
                  />
                </Field>
                <Field label="Department">
                  <input
                    value={form.department}
                    onChange={(event) => update('department', event.target.value)}
                    placeholder="e.g. Computer Science"
                    maxLength={120}
                  />
                </Field>
              </div>

              <div className="admin-form-grid">
                <Field label="Year level">
                  <select
                    value={form.yearLevel}
                    onChange={(event) => update('yearLevel', event.target.value)}
                  >
                    <option value="">Not specified</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        Year {year}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Phone">
                  <input
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    maxLength={30}
                  />
                </Field>
              </div>

              <Field label="Bio" hint="Up to 2,000 characters.">
                <textarea
                  rows={4}
                  value={form.bio}
                  onChange={(event) => update('bio', event.target.value)}
                  maxLength={2000}
                  placeholder="Tell clubs a little about your interests."
                />
              </Field>

              <div className="admin-form-actions">
                <button
                  type="submit"
                  className="admin-btn primary"
                  disabled={savingProfile || uploading}
                >
                  {savingProfile ? (
                    <Loader2 size={16} className="spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {savingProfile ? 'Saving...' : 'Save profile'}
                </button>
              </div>
            </form>
          </section>

          <section className="ws-card">
            <div className="ws-card-head">
              <div>
                <h2>Password</h2>
                <p>Use at least 8 characters with mixed case and a number.</p>
              </div>
              <span className="ws-mini-icon">
                <KeyRound size={16} />
              </span>
            </div>

            {passwordNotice ? (
              <Alert tone="success">{passwordNotice}</Alert>
            ) : null}
            {passwordError ? <Alert>{passwordError}</Alert> : null}

            <form className="admin-form" onSubmit={savePassword}>
              <Field label="Current password">
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwords.currentPassword}
                  onChange={(event) =>
                    setPasswords((current) => ({
                      ...current,
                      currentPassword: event.target.value,
                    }))
                  }
                  required
                  maxLength={72}
                />
              </Field>

              <div className="admin-form-grid">
                <Field label="New password">
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={passwords.newPassword}
                    onChange={(event) =>
                      setPasswords((current) => ({
                        ...current,
                        newPassword: event.target.value,
                      }))
                    }
                    required
                    minLength={8}
                    maxLength={72}
                  />
                </Field>
                <Field label="Confirm new password">
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={passwords.confirmPassword}
                    onChange={(event) =>
                      setPasswords((current) => ({
                        ...current,
                        confirmPassword: event.target.value,
                      }))
                    }
                    required
                    minLength={8}
                    maxLength={72}
                  />
                </Field>
              </div>

              <div className="admin-form-actions">
                <button
                  type="submit"
                  className="admin-btn primary"
                  disabled={savingPassword}
                >
                  {savingPassword ? (
                    <Loader2 size={16} className="spin" />
                  ) : (
                    <KeyRound size={16} />
                  )}
                  {savingPassword ? 'Updating...' : 'Change password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
