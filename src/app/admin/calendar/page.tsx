import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdminCalendarClient } from '@/components/calendar/AdminCalendarClient';

export default async function AdminCalendarPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Work Calendar & Holidays"
      breadcrumb="Admin / Holiday Management"
    >
      <AdminCalendarClient />
    </DashboardLayout>
  );
}
