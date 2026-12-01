'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import AdminShell from '@/components/admin/AdminShell';
import { useAuth } from '@/lib/auth-context';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  useEffect(() => {
    if (!loading && !isAdmin) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAdmin, loading, pathname, router]);

  if (loading) {
    return (
      <div className="admin-boot">
        <span className="admin-boot-mark">CP</span>
        <b>CampusPulse</b>
        <small>Verifying administrator session...</small>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="admin-boot">
        <span className="admin-boot-mark">CP</span>
        <b>Administrator access required</b>
        <small>Redirecting to the secure sign-in page...</small>
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
