'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar, humanize } from '@/components/admin/ui';
import NotificationBell from '@/components/workspace/NotificationBell';
import { useAuth } from '@/lib/auth-context';
import type { AuthUser } from '@/lib/types';

export interface WorkspaceNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

interface WorkspaceShellProps {
  user: AuthUser;
  navItems: WorkspaceNavItem[];
  workspaceKind: 'student' | 'leader';
  children: ReactNode;
}

export default function WorkspaceShell({
  user,
  navItems,
  workspaceKind,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const isLeader = workspaceKind === 'leader';
  const sectionLabel = isLeader ? 'Club leadership' : 'Campus workspace';
  const profileHref = isLeader ? '/leader/club' : '/settings';

  useEffect(() => {
    setSidebarOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const activeItem = [...navItems]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href),
    );

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="admin-brand">
          <div className="admin-brand-mark">
            <GraduationCap size={22} />
          </div>
          <div>
            <b>CampusPulse</b>
            <small>{isLeader ? 'Club leadership' : 'Student portal'}</small>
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
            <small>{sectionLabel}</small>
          </div>
          <ShieldCheck size={16} />
        </div>

        <p className="admin-nav-caption">
          {isLeader ? 'Manage your clubs' : 'Explore campus'}
        </p>
        <nav className="admin-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-nav-link${active ? ' active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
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
              <span>{sectionLabel}</span>
              <i>/</i>
              <b>{activeItem?.label ?? 'Overview'}</b>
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

            <NotificationBell />

            <div className="admin-dropdown-wrap" ref={profileRef}>
              <button
                type="button"
                className="admin-profile-btn"
                onClick={() => setProfileOpen((value) => !value)}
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
                  <Link href={profileHref} className="admin-profile-link">
                    <Settings size={16} />
                    {isLeader ? 'Club settings' : 'Profile settings'}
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
