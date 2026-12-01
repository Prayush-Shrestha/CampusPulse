'use client';

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  X,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

export type Tone = 'green' | 'blue' | 'amber' | 'red' | 'slate' | 'violet';

const toneByStatus: Record<string, Tone> = {
  ACTIVE: 'green',
  CONFIRMED: 'green',
  PUBLISHED: 'green',
  PRESENT: 'green',
  COMPLETED: 'blue',
  ONGOING: 'blue',
  ADMIN: 'blue',
  SUPER_ADMIN: 'violet',
  PENDING: 'amber',
  DRAFT: 'amber',
  WAITLISTED: 'amber',
  LATE: 'amber',
  CLUB_ADMIN: 'amber',
  REJECTED: 'red',
  SUSPENDED: 'red',
  CANCELLED: 'red',
  ABSENT: 'red',
  INACTIVE: 'slate',
  ARCHIVED: 'slate',
  EXCUSED: 'slate',
  LEFT: 'slate',
  STUDENT: 'slate',
};

export const statusTone = (status: string): Tone => toneByStatus[status] ?? 'slate';

export const humanize = (value: string): string =>
  value
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${statusTone(status)}`}>{humanize(status)}</span>;
}

export function RoleBadge({ role }: { role: string }) {
  return <span className={`badge ${statusTone(role)}`}>{humanize(role)}</span>;
}

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success' | 'info';
  children: ReactNode;
}) {
  return (
    <div className={`admin-alert ${tone}`} role="status">
      {children}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading data' }: { label?: string }) {
  return (
    <div className="admin-loading-block">
      <Loader2 size={22} className="spin" />
      <span>{label}...</span>
    </div>
  );
}

export function EmptyState({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="admin-empty">
      <span className="admin-empty-icon">
        <Inbox size={22} />
      </span>
      <b>{title}</b>
      <p>{message}</p>
    </div>
  );
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="admin-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`admin-modal${wide ? ' wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="admin-modal-head">
          <div>
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        <div className="admin-modal-body">{children}</div>
        {footer ? <div className="admin-modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  loading = false,
  danger = true,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  loading?: boolean;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={loading ? () => undefined : onCancel}
      footer={
        <>
          <button
            type="button"
            className="admin-btn ghost"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`admin-btn ${danger ? 'danger' : 'primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <Loader2 size={16} className="spin" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-body">
        {danger ? (
          <span className="confirm-icon">
            <AlertTriangle size={22} />
          </span>
        ) : null}
        <div>{message}</div>
      </div>
    </Modal>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="admin-pagination">
      <span>
        Showing {start}&ndash;{end} of {total}
      </span>
      <div className="admin-pagination-controls">
        <button
          type="button"
          className="admin-icon-btn"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={17} />
        </button>
        <span>
          Page {page} of {Math.max(totalPages, 1)}
        </span>
        <button
          type="button"
          className="admin-icon-btn"
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Avatar({
  firstName,
  lastName,
  src,
  size = 'md',
}: {
  firstName: string;
  lastName: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const label = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  return (
    <span className={`admin-avatar ${size}`}>
      {src ? (
        <span
          className="admin-avatar-image"
          style={{ backgroundImage: `url("${src}")` }}
        />
      ) : (
        label
      )}
    </span>
  );
}
