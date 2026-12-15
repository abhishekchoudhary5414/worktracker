import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';
import {
  getDayOfWeek,
  getISTDateString,
  parseDateOnlyToUTC,
} from '@/lib/utils/timezone';

export async function GET() {
  try {
    await requireAdmin();

    const todayStr = getISTDateString();
    const todayUTC = parseDateOnlyToUTC(todayStr);

    const [
      totalEmployees,
      activeEmployeesList,
      todayReports,
      recentSubmissions,
      settings,
      holidayToday,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'EMPLOYEE' } }),
      prisma.user.findMany({
        where: { role: 'EMPLOYEE', isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          designation: true,
          employeeCode: true,
          joiningDate: true,
        },
      }),
      prisma.workReport.findMany({
        where: { workDate: todayUTC },
        select: {
          id: true,
          employeeId: true,
          submittedAt: true,
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.workReport.findMany({
        take: 10,
        orderBy: { submittedAt: 'desc' },
        include: {
          employee: {
            select: { id: true, name: true, designation: true, employeeCode: true },
          },
          workSlot: {
            select: { slotNumber: true, startTime: true, endTime: true },
          },
        },
      }),
      prisma.workdaySettings.findUnique({ where: { id: 1 } }),
      prisma.holiday.findUnique({ where: { holidayDate: todayUTC } }),
    ]);

    const weeklyOffDays = settings?.weeklyOffDays ?? [0];
    const isHolidayOrOff =
      Boolean(holidayToday) || weeklyOffDays.includes(getDayOfWeek(todayStr));

    const reportsByEmployee = new Map<
      string,
      { count: number; lastSubmission: string | null }
    >();

    for (const r of todayReports) {
      const prev = reportsByEmployee.get(r.employeeId);
      if (!prev) {
        reportsByEmployee.set(r.employeeId, {
          count: 1,
          lastSubmission: r.submittedAt.toISOString(),
        });
      } else {
        prev.count += 1;
      }
    }

    let employeesWithFullReports = 0;
    let incompleteEmployees = 0;
    let totalPending = 0;

    const teamProgress = activeEmployeesList.map((emp) => {
      const info = reportsByEmployee.get(emp.id);
      const submitted = info?.count ?? 0;
      const pending = isHolidayOrOff ? 0 : Math.max(0, 8 - submitted);

      if (!isHolidayOrOff) {
        if (submitted >= 8) employeesWithFullReports += 1;
        else incompleteEmployees += 1;
        totalPending += pending;
      }

      return {
        id: emp.id,
        name: emp.name,
        designation: emp.designation,
        employeeCode: emp.employeeCode,
        submittedSlots: submitted,
        pendingSlots: pending,
        lastSubmission: info?.lastSubmission ?? null,
        status: isHolidayOrOff
          ? 'Holiday'
          : submitted >= 8
          ? 'Complete'
          : submitted > 0
          ? 'In Progress'
          : 'Not Started',
      };
    });

    return NextResponse.json({
      date: todayStr,
      isHolidayOrOff,
      holidayName: holidayToday?.holidayName ?? null,
      stats: {
        totalEmployees,
        activeEmployees: activeEmployeesList.length,
        reportsSubmittedToday: todayReports.length,
        pendingReports: totalPending,
        employeesWithFullReports,
        incompleteReports: incompleteEmployees,
      },
      teamProgress,
      recentSubmissions: recentSubmissions.map((r) => ({
        id: r.id,
        employeeId: r.employee.id,
        employeeName: r.employee.name,
        workDate: r.workDate.toISOString().slice(0, 10),
        slotNumber: r.workSlot.slotNumber,
        startTime: r.workSlot.startTime,
        endTime: r.workSlot.endTime,
        projectName: r.projectName,
        workDescription: r.workDescription,
        submittedAt: r.submittedAt.toISOString(),
        isLate: r.isLate,
      })),
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    console.error('GET /api/admin/reports/summary error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
