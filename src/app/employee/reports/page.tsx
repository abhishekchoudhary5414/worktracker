import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmployeeDashboardClient } from '@/components/reports/EmployeeDashboardClient';

export default async function EmployeeReportsPage() {
  const session = await getSession();
  if (!session || session.role !== 'EMPLOYEE') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="My Daily Reports"
      breadcrumb="Employee / Hourly Reporting"
    >
      <EmployeeDashboardClient />
    </DashboardLayout>
  );
}
