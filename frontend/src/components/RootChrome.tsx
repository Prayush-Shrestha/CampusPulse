'use client';

import { usePathname } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

export default function RootChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname.startsWith('/admin') || pathname.startsWith('/login')) {
    return <>{children}</>;
  }

  return (
    <div className="app-shell">
      <Sidebar />
      {children}
    </div>
  );
}
