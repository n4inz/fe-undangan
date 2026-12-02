import { redirect } from 'next/navigation';
import { requireStaffAccount } from '@/lib/serverAuth';
import RevenueAnalytics from './RevenueAnalytics';

export const metadata = { title: 'Analitik Pendapatan | Admin Panel' };

export default async function RevenueAnalyticsPage() {
  const { user } = await requireStaffAccount();
  if (user.role !== 'admin') redirect('/admin/list');

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Makassar' }).format(new Date());
  return <RevenueAnalytics today={today} />;
}
