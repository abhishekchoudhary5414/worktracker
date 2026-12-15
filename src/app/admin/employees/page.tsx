import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmployeesClient } from '@/components/employees/EmployeesClient';

export default async function AdminEmployeesPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Employees"
      breadcrumb="Admin / Employee Management"
    >
      <EmployeesClient />
    </DashboardLayout>
  );
}
