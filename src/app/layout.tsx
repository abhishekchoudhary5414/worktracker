import type { Metadata } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/common/ToastProvider';

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || 'https://worktracker.gracetechnologies.uk'
  ),
  title: 'Employee Worklog — Hourly Work Reporting & Management',
  description:
    'Transparent, date-wise, hour-by-hour employee work reporting and team management platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
