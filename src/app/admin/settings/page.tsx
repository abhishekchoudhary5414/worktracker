import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdminSettingsClient } from '@/components/settings/AdminSettingsClient';

export default async function AdminSettingsPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Settings"
      breadcrumb="Admin / Workday & Reporting Policies"
    >
      <AdminSettingsClient />
    </DashboardLayout>
  );
}
