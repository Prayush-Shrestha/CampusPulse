'use client';

import {
  BarChart3,
  CalendarDays,
  LayoutDashboard,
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

const leaderNav: WorkspaceNavItem[] = [
  { href: '/leader', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/leader/events', label: 'Events', icon: CalendarDays },
  { href: '/leader/memberships', label: 'Memberships', icon: UsersRound },
  { href: '/leader/club', label: 'Club settings', icon: Settings },
  { href: '/leader/statistics', label: 'Statistics', icon: BarChart3 },
];

export default function LeaderLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isLeader = user?.role === 'CLUB_ADMIN';

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (isAdminRole(user.role)) {
      router.replace('/admin');
      return;
    }

    if (user.role !== 'CLUB_ADMIN') {
      router.replace('/');
    }
  }, [loading, pathname, router, user]);

  if (loading) {
    return (
      <div className="admin-boot">
        <span className="admin-boot-mark">CP</span>
        <b>CampusPulse</b>
        <small>Verifying club leader session...</small>
      </div>
    );
  }

  if (!user || !isLeader) {
    return (
      <div className="admin-boot">
        <span className="admin-boot-mark">CP</span>
        <b>Club leader access required</b>
        <small>Redirecting to the secure sign-in page...</small>
      </div>
    );
  }

  return (
    <WorkspaceShell user={user} navItems={leaderNav} workspaceKind="leader">
      {children}
    </WorkspaceShell>
  );
}
