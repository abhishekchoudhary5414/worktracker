import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';
import {
  computeSlotStatus,
  getDayOfWeek,
  getISTDateString,
  parseDateOnlyToUTC,
} from '@/lib/utils/timezone';

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'daily';

    if (mode === 'daily') {
      const employeeId = searchParams.get('employeeId');
      const dateStr = searchParams.get('date') || getISTDateString();

      const employees = await prisma.user.findMany({
        where: { role: 'EMPLOYEE' },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          email: true,
          employeeCode: true,
          designation: true,
          isActive: true,
        },
      });

      const targetEmpId = employeeId || employees[0]?.id || null;
      if (!targetEmpId) {
        return NextResponse.json({
          employees: [],
          selectedEmployee: null,
          date: dateStr,
          dailySlots: [],
        });
      }

      const selectedEmployee =
        employees.find((e) => e.id === targetEmpId) || null;
      const targetDateUTC = parseDateOnlyToUTC(dateStr);

      const [slots, reports, settings, holiday] = await Promise.all([
        prisma.workSlot.findMany({
          where: { isActive: true },
          orderBy: { slotNumber: 'asc' },
        }),
        prisma.workReport.findMany({
          where: {
            employeeId: targetEmpId,
            workDate: targetDateUTC,
          },
          include: { workSlot: true },
        }),
        prisma.workdaySettings.findUnique({ where: { id: 1 } }),
        prisma.holiday.findUnique({ where: { holidayDate: targetDateUTC } }),
      ]);

      const weeklyOffDays = settings?.weeklyOffDays ?? [0];
      const isHolidayOrOff =
        Boolean(holiday) || weeklyOffDays.includes(getDayOfWeek(dateStr));
      const reportMap = new Map(reports.map((r) => [r.workSlotId, r]));

      const dailySlots = slots.map((slot) => {
        const rep = reportMap.get(slot.id) ?? null;
        const status = computeSlotStatus(
          dateStr,
          slot.startTime,
          slot.endTime,
          rep ? { isLate: rep.isLate } : null,
          isHolidayOrOff
        );

        return {
          slot,
          report: rep
            ? {
                ...rep,
                workDate: rep.workDate.toISOString().slice(0, 10),
                submittedAt: rep.submittedAt.toISOString(),
                updatedAt: rep.updatedAt.toISOString(),
              }
            : null,
          status,
        };
      });

      return NextResponse.json({
        employees,
        selectedEmployee,
        date: dateStr,
        isHolidayOrOff,
        holidayName: holiday?.holidayName ?? null,
        dailySlots,
      });
    }

    // History mode across all employees
    const employeeId = searchParams.get('employeeId');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const project = searchParams.get('project')?.trim();
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 20)));

    const where: Record<string, unknown> = {};
    if (employeeId && employeeId !== 'all') {
      where.employeeId = employeeId;
    }
    if (from || to) {
      const dateFilter: Record<string, Date> = {};
      if (from) dateFilter.gte = parseDateOnlyToUTC(from);
      if (to) dateFilter.lte = parseDateOnlyToUTC(to);
      where.workDate = dateFilter;
    }
    if (project) {
      where.projectName = { contains: project, mode: 'insensitive' };
    }

    const [total, items] = await Promise.all([
      prisma.workReport.count({ where }),
      prisma.workReport.findMany({
        where,
        orderBy: [{ workDate: 'desc' }, { submittedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          workSlot: true,
          employee: {
            select: {
              id: true,
              name: true,
              email: true,
              employeeCode: true,
              designation: true,
              isActive: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      items: items.map((r) => ({
        ...r,
        workDate: r.workDate.toISOString().slice(0, 10),
        submittedAt: r.submittedAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    console.error('GET /api/admin/reports error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
