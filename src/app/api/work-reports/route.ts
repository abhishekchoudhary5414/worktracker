import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth/session';
import { createWorkReportSchema } from '@/lib/validations';
import {
  computeSlotStatus,
  getDayOfWeek,
  getISTDateString,
  isSubmissionLate,
  parseDateOnlyToUTC,
} from '@/lib/utils/timezone';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'daily'; // daily | history
    const dateStr = searchParams.get('date') || getISTDateString();

    if (mode === 'daily') {
      const targetDateUTC = parseDateOnlyToUTC(dateStr);
      const [slots, reports, settings, holiday] = await Promise.all([
        prisma.workSlot.findMany({
          where: { isActive: true },
          orderBy: { slotNumber: 'asc' },
        }),
        prisma.workReport.findMany({
          where: {
            employeeId: user.userId,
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
        date: dateStr,
        isHolidayOrOff,
        holidayName: holiday?.holidayName ?? null,
        allowReportEditing: settings?.allowReportEditing ?? true,
        dailySlots,
      });
    }

    // History mode: newest entries first, database-sorted & paginated
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const project = searchParams.get('project')?.trim();
    const slotId = searchParams.get('slotId');
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 20)));

    const where: Record<string, unknown> = {
      employeeId: user.userId,
    };

    if (from || to) {
      const dateFilter: Record<string, Date> = {};
      if (from) dateFilter.gte = parseDateOnlyToUTC(from);
      if (to) dateFilter.lte = parseDateOnlyToUTC(to);
      where.workDate = dateFilter;
    }

    if (project) {
      where.projectName = { contains: project, mode: 'insensitive' };
    }

    if (slotId) {
      where.workSlotId = Number(slotId);
    }

    const [total, items] = await Promise.all([
      prisma.workReport.count({ where }),
      prisma.workReport.findMany({
        where,
        orderBy: [{ workDate: 'desc' }, { submittedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: { workSlot: true },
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
    console.error('GET /api/work-reports error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const parsed = createWorkReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const {
      workDate,
      workSlotId,
      projectName,
      workDescription,
      additionalNotes,
      documentUrl,
      documentName,
      documents,
    } = parsed.data;

    const todayStr = getISTDateString();
    const settings = await prisma.workdaySettings.findUnique({ where: { id: 1 } });

    if (workDate < todayStr && settings && !settings.allowPreviousDateReports) {
      return NextResponse.json(
        { error: 'Previous-date report submissions are disabled by admin.' },
        { status: 403 }
      );
    }

    const slot = await prisma.workSlot.findUnique({ where: { id: workSlotId } });
    if (!slot || !slot.isActive) {
      return NextResponse.json({ error: 'Invalid work slot' }, { status: 400 });
    }

    const workDateUTC = parseDateOnlyToUTC(workDate);

    const existing = await prisma.workReport.findUnique({
      where: {
        employeeId_workDate_workSlotId: {
          employeeId: user.userId,
          workDate: workDateUTC,
          workSlotId,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'A report for this date and hourly slot already exists.' },
        { status: 409 }
      );
    }

    const now = new Date();
    const isLate = isSubmissionLate(workDate, slot.endTime, now);

    if (isLate && settings && !settings.allowLateSubmissions) {
      return NextResponse.json(
        { error: 'Late submissions are disabled by admin.' },
        { status: 403 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const report = await tx.workReport.create({
        data: {
          employeeId: user.userId,
          workDate: workDateUTC,
          workSlotId,
          projectName: projectName || null,
          workDescription,
          additionalNotes: additionalNotes || null,
          documentUrl: documentUrl || null,
          documentName: documentName || null,
          documents: documents ?? undefined,
          submittedAt: now,
          isLate,
        },
        include: { workSlot: true },
      });

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: 'CREATE_WORK_REPORT',
          entityType: 'WorkReport',
          entityId: report.id,
          newValues: {
            workDate,
            workSlotId,
            projectName: report.projectName,
            workDescription: report.workDescription,
          },
        },
      });

      return report;
    });

    return NextResponse.json(
      {
        report: {
          ...created,
          workDate: created.workDate.toISOString().slice(0, 10),
          submittedAt: created.submittedAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('POST /api/work-reports error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
