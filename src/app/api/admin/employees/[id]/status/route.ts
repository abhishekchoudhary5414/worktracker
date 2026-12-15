import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await req.json();
    const isActive = Boolean(body.isActive);

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing || existing.role !== 'EMPLOYEE') {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { isActive },
      }),
      prisma.auditLog.create({
        data: {
          userId: admin.userId,
          action: isActive ? 'ACTIVATE_EMPLOYEE' : 'DEACTIVATE_EMPLOYEE',
          entityType: 'User',
          entityId: id,
          oldValues: { isActive: existing.isActive },
          newValues: { isActive },
        },
      }),
    ]);

    return NextResponse.json({ success: true, isActive });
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
