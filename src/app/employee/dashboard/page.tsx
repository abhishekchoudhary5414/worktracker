import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmployeeDashboardClient } from '@/components/reports/EmployeeDashboardClient';

export default async function EmployeeDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== 'EMPLOYEE') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title={`Welcome, ${session.name}`}
      breadcrumb={`${session.designation} · ${session.employeeCode}`}
    >
      <EmployeeDashboardClient />
    </DashboardLayout>
  );
}
