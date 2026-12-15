import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdminDashboardClient } from '@/components/dashboard/AdminDashboardClient';

export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Admin Dashboard"
      breadcrumb="Overview / Team Reporting"
    >
      <AdminDashboardClient />
    </DashboardLayout>
  );
}
