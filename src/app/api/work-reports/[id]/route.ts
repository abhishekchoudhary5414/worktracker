import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth/session';
import { updateWorkReportSchema } from '@/lib/validations';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json();
    const parsed = updateWorkReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const existing = await prisma.workReport.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    if (existing.employeeId !== user.userId && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const settings = await prisma.workdaySettings.findUnique({ where: { id: 1 } });
    if (user.role === 'EMPLOYEE' && settings && !settings.allowReportEditing) {
      return NextResponse.json(
        { error: 'Report editing is currently disabled by admin.' },
        { status: 403 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const report = await tx.workReport.update({
        where: { id },
        data: {
          projectName: parsed.data.projectName ?? null,
          workDescription: parsed.data.workDescription,
          additionalNotes: parsed.data.additionalNotes ?? null,
          ...(parsed.data.documentUrl !== undefined
            ? { documentUrl: parsed.data.documentUrl }
            : {}),
          ...(parsed.data.documentName !== undefined
            ? { documentName: parsed.data.documentName }
            : {}),
          ...(parsed.data.documents !== undefined
            ? { documents: parsed.data.documents ?? undefined }
            : {}),
        },
        include: { workSlot: true },
      });

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: 'UPDATE_WORK_REPORT',
          entityType: 'WorkReport',
          entityId: id,
          oldValues: {
            projectName: existing.projectName,
            workDescription: existing.workDescription,
            additionalNotes: existing.additionalNotes,
          },
          newValues: {
            projectName: report.projectName,
            workDescription: report.workDescription,
            additionalNotes: report.additionalNotes,
          },
        },
      });

      return report;
    });

    return NextResponse.json({
      report: {
        ...updated,
        workDate: updated.workDate.toISOString().slice(0, 10),
        submittedAt: updated.submittedAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('PATCH /api/work-reports/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
