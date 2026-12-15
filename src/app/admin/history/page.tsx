import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdminHistoryClient } from '@/components/reports/AdminHistoryClient';

export default async function AdminHistoryPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Work History"
      breadcrumb="Admin / Organization-Wide Historical Records"
    >
      <AdminHistoryClient />
    </DashboardLayout>
  );
}
