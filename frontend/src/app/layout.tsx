import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import RootChrome from '@/components/RootChrome';

export const metadata: Metadata = {
  title: 'CampusPulse | Campus Operations',
  description: 'Campus events and club management dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <RootChrome>{children}</RootChrome>
        </AuthProvider>
      </body>
    </html>
  );
}
