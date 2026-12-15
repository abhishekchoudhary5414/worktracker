import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdminAnalyticsClient } from '@/components/charts/AdminAnalyticsClient';

export default async function AdminAnalyticsPage() {
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <DashboardLayout
      user={session}
      title="Analytics"
      breadcrumb="Admin / Reporting Trends & Metrics"
    >
      <AdminAnalyticsClient />
    </DashboardLayout>
  );
}
