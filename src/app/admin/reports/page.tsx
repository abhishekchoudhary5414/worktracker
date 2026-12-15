import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdminDailyReportsClient } from '@/components/reports/AdminDailyReportsClient';

export default async function AdminReportsPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Daily Work Reports"
      breadcrumb="Admin / Employee Switching & Hourly Inspection"
    >
      <Suspense fallback={<div className="card" style={{ padding: 32 }}>Loading...</div>}>
        <AdminDailyReportsClient />
      </Suspense>
    </DashboardLayout>
  );
}
