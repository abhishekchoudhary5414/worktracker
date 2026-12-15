import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';
import {
  addDaysToDateString,
  getISTDateString,
  parseDateOnlyToUTC,
} from '@/lib/utils/timezone';

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const today = getISTDateString();
    const from = searchParams.get('from') || addDaysToDateString(today, -13);
    const to = searchParams.get('to') || today;

    const fromUTC = parseDateOnlyToUTC(from);
    const toUTC = parseDateOnlyToUTC(to);

    const [reports, employees] = await Promise.all([
      prisma.workReport.findMany({
        where: {
          workDate: { gte: fromUTC, lte: toUTC },
        },
        select: {
          workDate: true,
          employeeId: true,
          isLate: true,
        },
      }),
      prisma.user.findMany({
        where: { role: 'EMPLOYEE', isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const dailyMap = new Map<string, { date: string; submitted: number; late: number }>();
    const empMap = new Map<string, number>();

    for (const r of reports) {
      const dStr = r.workDate.toISOString().slice(0, 10);
      const entry = dailyMap.get(dStr) || { date: dStr, submitted: 0, late: 0 };
      entry.submitted += 1;
      if (r.isLate) entry.late += 1;
      dailyMap.set(dStr, entry);

      empMap.set(r.employeeId, (empMap.get(r.employeeId) || 0) + 1);
    }

    const dailyTrends = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const employeeComparison = employees.map((e) => ({
      name: e.name,
      reports: empMap.get(e.id) || 0,
    }));

    return NextResponse.json({
      from,
      to,
      totalReports: reports.length,
      lateReports: reports.filter((r) => r.isLate).length,
      activeEmployees: employees.length,
      dailyTrends,
      employeeComparison,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
