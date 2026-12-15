import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmployeeSettingsClient } from '@/components/settings/EmployeeSettingsClient';

export default async function EmployeeSettingsPage() {
  const session = await getSession();
  if (!session || session.role !== 'EMPLOYEE') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Settings"
      breadcrumb="Employee / Account Security"
    >
      <EmployeeSettingsClient />
    </DashboardLayout>
  );
}
