'use client';

import Link from 'next/link';
import {
  Bell,
  BellRing,
  CheckCheck,
  Inbox,
  Loader2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type {
  NotificationItem,
  NotificationListData,
} from '@/lib/workspace-types';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<NotificationListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const result = await api.get<NotificationListData>(
        '/notifications?limit=8',
      );
      setData(result.data);
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'Notifications could not be loaded.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const markAllRead = async () => {
    setMarking(true);
    try {
      await api.patch('/notifications/read-all');
      await load();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'Notifications could not be updated.',
      );
    } finally {
      setMarking(false);
    }
  };

  const markRead = async (notification: NotificationItem) => {
    if (notification.isRead) return;

    setData((current) =>
      current
        ? {
            ...current,
            unread: Math.max(current.unread - 1, 0),
            items: current.items.map((item) =>
              item.id === notification.id
                ? { ...item, isRead: true, readAt: new Date().toISOString() }
                : item,
            ),
          }
        : current,
    );

    try {
      await api.patch(`/notifications/${notification.id}/read`);
    } catch {
      // The next poll will restore the authoritative unread state.
    }
  };

  const unread = data?.unread ?? 0;

  return (
    <div className="admin-dropdown-wrap" ref={containerRef}>
      <button
        type="button"
        className="admin-icon-btn admin-bell"
        onClick={() => {
          setOpen((value) => !value);
          void load();
        }}
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell size={19} />
        {unread > 0 ? <i>{unread > 9 ? '9+' : unread}</i> : null}
      </button>

      {open ? (
        <div className="admin-dropdown admin-notifications workspace-notifications">
          <div className="admin-dropdown-head">
            <b>Notifications</b>
            <span>{unread} unread</span>
          </div>

          {unread > 0 ? (
            <div className="workspace-notification-tools">
              <button
                type="button"
                className="admin-btn ghost small"
                onClick={() => void markAllRead()}
                disabled={marking}
              >
                {marking ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <CheckCheck size={14} />
                )}
                Mark all read
              </button>
            </div>
          ) : null}

          <div className="admin-notification-list">
            {loading && !data ? (
              <div className="workspace-notification-state">
                <Loader2 size={18} className="spin" />
                Loading notifications...
              </div>
            ) : error ? (
              <div className="workspace-notification-state error">{error}</div>
            ) : data && data.items.length > 0 ? (
              data.items.map((notification) => (
                <Link
                  key={notification.id}
                  href={notification.link ?? '/'}
                  className={`admin-notification${notification.isRead ? '' : ' unread'}`}
                  onClick={() => {
                    void markRead(notification);
                    setOpen(false);
                  }}
                >
                  <span className="admin-notification-icon event">
                    <BellRing size={16} />
                  </span>
                  <div>
                    <b>{notification.title}</b>
                    <small className="workspace-notification-message">
                      {notification.message}
                    </small>
                    <small>{timeAgo(notification.createdAt)}</small>
                  </div>
                  {!notification.isRead ? <i className="workspace-unread-dot" /> : null}
                </Link>
              ))
            ) : (
              <div className="workspace-notification-state">
                <Inbox size={18} />
                No notifications yet.
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
