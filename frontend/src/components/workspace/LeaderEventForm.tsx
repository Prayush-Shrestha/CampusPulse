'use client';

import { CalendarDays, ImagePlus, Loader2, Save } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Field, Modal } from '@/components/admin/ui';
import { api, ApiError } from '@/lib/api';
import type { LeaderEvent } from '@/lib/workspace-types';
import type { EventCategory } from '@/lib/types';

const categories: EventCategory[] = [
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

const toInputValue = (value: string | null | undefined): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const defaultWindow = () => {
  const start = new Date();
  start.setDate(start.getDate() + 7);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start);
  end.setHours(12, 0, 0, 0);
  const deadline = new Date(start);
  deadline.setDate(deadline.getDate() - 1);
  deadline.setHours(23, 59, 0, 0);
  return {
    startAt: toInputValue(start.toISOString()),
    endAt: toInputValue(end.toISOString()),
    registrationDeadline: toInputValue(deadline.toISOString()),
  };
};

interface EventFormState {
  title: string;
  description: string;
  category: EventCategory;
  clubId: string;
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  location: string;
  isOnline: boolean;
  meetingUrl: string;
  capacity: string;
  bannerUrl: string;
  requiresRegistration: boolean;
}

const initialForm = (
  event: LeaderEvent | null,
  clubs: ClubOption[],
  defaultClubId?: string,
): EventFormState => {
  if (event) {
    return {
      title: event.title,
      description: event.description,
      category: event.category,
      clubId: event.club?.id ?? clubs[0]?.id ?? '',
      startAt: toInputValue(event.startAt),
      endAt: toInputValue(event.endAt),
      registrationDeadline: toInputValue(event.registrationDeadline),
      location: event.location,
      isOnline: event.isOnline,
      meetingUrl: event.meetingUrl ?? '',
      capacity: event.capacity === null ? '' : String(event.capacity),
      bannerUrl: event.bannerUrl ?? '',
      requiresRegistration: event.requiresRegistration,
    };
  }

  const window = defaultWindow();
  return {
    title: '',
    description: '',
    category: 'WORKSHOP',
    clubId: defaultClubId ?? clubs[0]?.id ?? '',
    ...window,
    location: '',
    isOnline: false,
    meetingUrl: '',
    capacity: '',
    bannerUrl: '',
    requiresRegistration: true,
  };
};

const extractFieldErrors = (cause: unknown): Record<string, string> => {
  if (!(cause instanceof ApiError)) return {};
  const result: Record<string, string> = {};

  for (const detail of cause.details) {
    if (
      detail &&
      typeof detail === 'object' &&
      'field' in detail &&
      'message' in detail
    ) {
      const field = String((detail as { field: unknown }).field);
      if (!result[field]) {
        result[field] = String((detail as { message: unknown }).message);
      }
    }
  }

  return result;
};

export interface ClubOption {
  id: string;
  name: string;
}

interface LeaderEventFormProps {
  open: boolean;
  event: LeaderEvent | null;
  clubs: ClubOption[];
  defaultClubId?: string;
  onClose: () => void;
  onSaved: (message: string, event: LeaderEvent) => void;
}

export default function LeaderEventForm({
  open,
  event,
  clubs,
  defaultClubId,
  onClose,
  onSaved,
}: LeaderEventFormProps) {
  const [form, setForm] = useState<EventFormState>(() =>
    initialForm(event, clubs, defaultClubId),
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setForm(initialForm(event, clubs, defaultClubId));
    setError(null);
    setFieldErrors({});
    setUploadError(null);
    // Reset only when the dialog opens or switches target.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id]);

  const update = <K extends keyof EventFormState>(
    key: K,
    value: EventFormState[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const handleBanner = async (file: File) => {
    setUploading(true);
    setUploadError(null);

    try {
      const result = await api.upload<{ url: string }>('/uploads/image', file);
      update('bannerUrl', result.data.url);
    } catch (cause) {
      setUploadError(
        cause instanceof ApiError
          ? cause.message
          : 'The banner image could not be uploaded.',
      );
    } finally {
      setUploading(false);
      if (bannerInput.current) bannerInput.current.value = '';
    }
  };

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setError(null);
    setFieldErrors({});

    if (!form.clubId) {
      setError('Select one of your clubs for this event.');
      return;
    }

    if (new Date(form.endAt) <= new Date(form.startAt)) {
      setError('The event must end after it starts.');
      return;
    }

    if (
      form.registrationDeadline &&
      new Date(form.registrationDeadline) > new Date(form.startAt)
    ) {
      setError('The registration deadline must be on or before the event start.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      clubId: form.clubId,
      startAt: new Date(form.startAt).toISOString(),
      endAt: new Date(form.endAt).toISOString(),
      registrationDeadline: form.registrationDeadline
        ? new Date(form.registrationDeadline).toISOString()
        : null,
      location: form.location.trim(),
      isOnline: form.isOnline,
      meetingUrl: form.meetingUrl.trim() || null,
      capacity: form.capacity ? Number(form.capacity) : null,
      bannerUrl: form.bannerUrl.trim() || null,
      requiresRegistration: form.requiresRegistration,
    };

    setSaving(true);

    try {
      if (event) {
        const result = await api.patch<LeaderEvent>(
          `/leader/events/${event.id}`,
          payload,
        );
        onSaved('Event updated.', result.data);
      } else {
        const result = await api.post<LeaderEvent>('/leader/events', payload);
        onSaved('Event created as a draft.', result.data);
      }
    } catch (cause) {
      setFieldErrors(extractFieldErrors(cause));
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'The event could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (key: string) =>
    fieldErrors[key] ? <small className="ws-field-error">{fieldErrors[key]}</small> : null;

  return (
    <Modal
      open={open}
      title={event ? 'Edit event' : 'Create an event'}
      description={
        event
          ? 'Changes to a submitted event return it to the approval queue.'
          : 'New events start as drafts. Submit them for administrator approval when ready.'
      }
      onClose={saving ? () => undefined : onClose}
      wide
      footer={
        <>
          <button
            type="button"
            className="admin-btn ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="leader-event-form"
            className="admin-btn primary"
            disabled={saving || uploading}
          >
            {saving ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Save size={16} />
            )}
            {saving ? 'Saving...' : event ? 'Save changes' : 'Create draft'}
          </button>
        </>
      }
    >
      {error ? <Alert>{error}</Alert> : null}

      <form id="leader-event-form" className="admin-form" onSubmit={submit}>
        <Field label="Event title">
          <input
            value={form.title}
            onChange={(changeEvent) => update('title', changeEvent.target.value)}
            required
            minLength={3}
            maxLength={200}
            placeholder="e.g. Campus robotics showcase"
          />
          {fieldError('title')}
        </Field>

        <Field label="Description" hint="What should students expect from this event?">
          <textarea
            rows={4}
            value={form.description}
            onChange={(changeEvent) =>
              update('description', changeEvent.target.value)
            }
            required
            minLength={10}
            maxLength={10000}
          />
          {fieldError('description')}
        </Field>

        <div className="admin-form-grid">
          <Field label="Club">
            <select
              value={form.clubId}
              onChange={(changeEvent) => update('clubId', changeEvent.target.value)}
              required
            >
              <option value="">Select a club</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
            {fieldError('clubId')}
          </Field>
          <Field label="Category">
            <select
              value={form.category}
              onChange={(changeEvent) =>
                update('category', changeEvent.target.value as EventCategory)
              }
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category.charAt(0) + category.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
            {fieldError('category')}
          </Field>
        </div>

        <div className="admin-form-grid">
          <Field label="Starts">
            <input
              type="datetime-local"
              value={form.startAt}
              onChange={(changeEvent) =>
                update('startAt', changeEvent.target.value)
              }
              required
            />
            {fieldError('startAt')}
          </Field>
          <Field label="Ends">
            <input
              type="datetime-local"
              value={form.endAt}
              onChange={(changeEvent) => update('endAt', changeEvent.target.value)}
              required
            />
            {fieldError('endAt')}
          </Field>
        </div>

        <div className="admin-form-grid">
          <Field
            label="Registration deadline"
            hint="Leave empty to allow registration until the event starts."
          >
            <input
              type="datetime-local"
              value={form.registrationDeadline}
              onChange={(changeEvent) =>
                update('registrationDeadline', changeEvent.target.value)
              }
            />
            {fieldError('registrationDeadline')}
          </Field>
          <Field label="Capacity" hint="Leave empty for unlimited places.">
            <input
              type="number"
              min={1}
              max={100000}
              value={form.capacity}
              onChange={(changeEvent) => update('capacity', changeEvent.target.value)}
              placeholder="Unlimited"
            />
            {fieldError('capacity')}
          </Field>
        </div>

        <Field label="Location">
          <input
            value={form.location}
            onChange={(changeEvent) => update('location', changeEvent.target.value)}
            required
            minLength={2}
            maxLength={200}
            placeholder="e.g. Main Auditorium"
          />
          {fieldError('location')}
        </Field>

        <label className="ws-check">
          <input
            type="checkbox"
            checked={form.isOnline}
            onChange={(changeEvent) => update('isOnline', changeEvent.target.checked)}
          />
          <span>
            <b>Online event</b>
            <small>Students join through a meeting link.</small>
          </span>
        </label>

        {form.isOnline ? (
          <Field label="Meeting URL">
            <input
              type="url"
              value={form.meetingUrl}
              onChange={(changeEvent) =>
                update('meetingUrl', changeEvent.target.value)
              }
              placeholder="https://meet.example.com/room"
            />
            {fieldError('meetingUrl')}
          </Field>
        ) : null}

        <label className="ws-check">
          <input
            type="checkbox"
            checked={form.requiresRegistration}
            onChange={(changeEvent) =>
              update('requiresRegistration', changeEvent.target.checked)
            }
          />
          <span>
            <b>Requires registration</b>
            <small>Students reserve a place and may be waitlisted.</small>
          </span>
        </label>

        <Field label="Banner image" hint="Optional. JPEG, PNG, WEBP or GIF up to 5 MB.">
          <div className="ws-upload-row">
            <div
              className="ws-upload-preview"
              style={
                form.bannerUrl
                  ? { backgroundImage: `url("${form.bannerUrl}")` }
                  : undefined
              }
            >
              {form.bannerUrl ? null : <CalendarDays size={20} />}
            </div>
            <button
              type="button"
              className="admin-btn ghost small"
              onClick={() => bannerInput.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <ImagePlus size={14} />
              )}
              {uploading ? 'Uploading...' : form.bannerUrl ? 'Replace image' : 'Upload image'}
            </button>
            {form.bannerUrl ? (
              <button
                type="button"
                className="admin-btn ghost small"
                onClick={() => update('bannerUrl', '')}
              >
                Remove
              </button>
            ) : null}
            <input
              ref={bannerInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={(changeEvent) => {
                const file = changeEvent.target.files?.[0];
                if (file) void handleBanner(file);
              }}
            />
          </div>
          {uploadError ? <small className="ws-field-error">{uploadError}</small> : null}
          {fieldError('bannerUrl')}
        </Field>
      </form>
    </Modal>
  );
}
