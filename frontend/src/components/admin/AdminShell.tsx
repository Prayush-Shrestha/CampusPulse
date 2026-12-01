'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useAdminFetch } from '@/lib/use-admin-fetch';
import { humanize, Avatar } from '@/components/admin/ui';
import { timeAgo } from '@/lib/format';
import type { DashboardData } from '@/lib/types';

const navItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/events', label: 'Events', icon: CalendarDays },
  { href: '/admin/clubs', label: 'Clubs', icon: Building2 },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/reports', label: 'Reports', icon: FileText },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { data } = useAdminFetch<DashboardData>('/admin/dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSidebarOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const activeItem = navItems.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href),
  );
  const pendingCount = data?.stats.pendingApprovals ?? 0;

  if (!user) return null;

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="admin-brand">
          <div className="admin-brand-mark">
            <GraduationCap size={22} />
          </div>
          <div>
            <b>CampusPulse</b>
            <small>Admin console</small>
          </div>
          <button
            type="button"
            className="admin-icon-btn admin-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="admin-workspace">
          <span className="admin-workspace-mark">NU</span>
          <div>
            <b>Northfield University</b>
            <small>Central administration</small>
          </div>
          <ShieldCheck size={16} />
        </div>

        <p className="admin-nav-caption">Management</p>
        <nav className="admin-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const badge =
              item.href === '/admin/events'
                ? data?.stats.pendingEventApprovals
                : item.href === '/admin/clubs'
                  ? data?.stats.pendingClubApprovals
                  : undefined;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-nav-link${active ? ' active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {badge ? <em>{badge}</em> : null}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <Link href="/" className="admin-workspace-link">
            <LayoutDashboard size={16} />
            Campus workspace
          </Link>
          <div className="admin-side-profile">
            <Avatar
              firstName={user.firstName}
              lastName={user.lastName}
              src={user.avatarUrl}
            />
            <div>
              <b>
                {user.firstName} {user.lastName}
              </b>
              <small>{humanize(user.role)}</small>
            </div>
            <button
              type="button"
              className="admin-icon-btn"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen ? (
        <button
          type="button"
          className="admin-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      ) : null}

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-icon-btn admin-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="admin-crumb">
              <span>Administration</span>
              <i>/</i>
              <b>{activeItem?.label ?? 'Dashboard'}</b>
            </div>
          </div>

          <div className="admin-topbar-actions">
            <span className="admin-topbar-date">
              {new Intl.DateTimeFormat('en-GB', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }).format(new Date())}
            </span>

            <div className="admin-dropdown-wrap" ref={notificationsRef}>
              <button
                type="button"
                className="admin-icon-btn admin-bell"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell size={19} />
                {pendingCount > 0 ? <i>{pendingCount > 9 ? '9+' : pendingCount}</i> : null}
              </button>
              {notificationsOpen ? (
                <div className="admin-dropdown admin-notifications">
                  <div className="admin-dropdown-head">
                    <b>Notifications</b>
                    <span>{pendingCount} pending</span>
                  </div>
                  <div className="admin-notification-list">
                    {data?.pendingEvents.map((event) => (
                      <Link key={event.id} href="/admin/events" className="admin-notification">
                        <span className="admin-notification-icon event">
                          <CalendarDays size={16} />
                        </span>
                        <div>
                          <b>{event.title}</b>
                          <small>
                            Event approval &middot; {timeAgo(event.createdAt)}
                          </small>
                        </div>
                      </Link>
                    ))}
                    {data?.pendingClubs.map((club) => (
                      <Link key={club.id} href="/admin/clubs" className="admin-notification">
                        <span className="admin-notification-icon club">
                          <Building2 size={16} />
                        </span>
                        <div>
                          <b>{club.name}</b>
                          <small>
                            Club request &middot; {timeAgo(club.createdAt)}
                          </small>
                        </div>
                      </Link>
                    ))}
                    {pendingCount === 0 ? (
                      <p className="admin-notification-empty">
                        You are all caught up. No approvals are waiting.
                      </p>
                    ) : null}
                  </div>
                  <div className="admin-dropdown-foot">
                    <Link href="/admin/events">Review events</Link>
                    <Link href="/admin/clubs">Review clubs</Link>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="admin-dropdown-wrap" ref={profileRef}>
              <button
                type="button"
                className="admin-profile-btn"
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileOpen}
              >
                <Avatar
                  firstName={user.firstName}
                  lastName={user.lastName}
                  src={user.avatarUrl}
                  size="sm"
                />
                <span>
                  <b>
                    {user.firstName} {user.lastName}
                  </b>
                  <small>{humanize(user.role)}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {profileOpen ? (
                <div className="admin-dropdown admin-profile-menu">
                  <div className="admin-profile-summary">
                    <Avatar
                      firstName={user.firstName}
                      lastName={user.lastName}
                      src={user.avatarUrl}
                      size="lg"
                    />
                    <div>
                      <b>
                        {user.firstName} {user.lastName}
                      </b>
                      <small>{user.email}</small>
                    </div>
                  </div>
                  <div className="admin-profile-meta">
                    <span>{humanize(user.role)}</span>
                    <span>{humanize(user.status)}</span>
                  </div>
                  <Link href="/admin/reports" className="admin-profile-link">
                    <FileText size={16} />
                    Generate reports
                  </Link>
                  <button
                    type="button"
                    className="admin-profile-link danger"
                    onClick={() => void logout()}
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
