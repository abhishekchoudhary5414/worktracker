import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmployeeHistoryClient } from '@/components/reports/EmployeeHistoryClient';

export default async function EmployeeHistoryPage() {
  const session = await getSession();
  if (!session || session.role !== 'EMPLOYEE') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Work History"
      breadcrumb="Employee / Historical Reports"
    >
      <EmployeeHistoryClient />
    </DashboardLayout>
  );
}
