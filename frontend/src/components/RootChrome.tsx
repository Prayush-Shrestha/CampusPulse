'use client';

import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  Settings,
  UsersRound,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import WorkspaceShell, {
  type WorkspaceNavItem,
} from '@/components/workspace/WorkspaceShell';
import { useAuth } from '@/lib/auth-context';
import { isAdminRole } from '@/lib/roles';

const studentNav: WorkspaceNavItem[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/events', label: 'Events', icon: CalendarDays },
  { href: '/clubs', label: 'Clubs', icon: UsersRound },
  { href: '/registrations', label: 'My registrations', icon: ClipboardList },
  { href: '/attendance', label: 'My attendance', icon: CheckCircle2 },
  { href: '/announcements', label: 'Announcements', icon: Megaphone },
  { href: '/settings', label: 'Profile settings', icon: Settings },
];

export default function RootChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();

  const isPublic = pathname.startsWith('/login') || pathname.startsWith('/register');
  const isAdmin = pathname.startsWith('/admin');
  const isLeader = pathname.startsWith('/leader');
  const isWorkspace = !isPublic && !isAdmin && !isLeader;

  useEffect(() => {
    if (!isWorkspace || loading) return;

    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (isAdminRole(user.role)) {
      router.replace('/admin');
    }
  }, [isWorkspace, loading, pathname, router, user]);

  if (isPublic || isAdmin || isLeader) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="admin-boot">
        <span className="admin-boot-mark">CP</span>
        <b>CampusPulse</b>
        <small>Verifying your campus session...</small>
      </div>
    );
  }

  if (!user || isAdminRole(user.role)) {
    return (
      <div className="admin-boot">
        <span className="admin-boot-mark">CP</span>
        <b>CampusPulse</b>
        <small>Redirecting to sign in...</small>
      </div>
    );
  }

  return (
    <WorkspaceShell user={user} navItems={studentNav} workspaceKind="student">
      {children}
    </WorkspaceShell>
  );
}
