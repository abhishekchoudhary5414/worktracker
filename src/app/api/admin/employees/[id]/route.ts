import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';
import { updateEmployeeSchema } from '@/lib/validations';
import { parseDateOnlyToUTC } from '@/lib/utils/timezone';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        employeeCode: true,
        role: true,
        designation: true,
        joiningDate: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!user || user.role !== 'EMPLOYEE') {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    return NextResponse.json({
      employee: {
        ...user,
        joiningDate: user.joiningDate.toISOString().slice(0, 10),
      },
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await req.json();
    const parsed = updateEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing || existing.role !== 'EMPLOYEE') {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.email !== undefined) {
      const normalized = parsed.data.email.toLowerCase();
      if (normalized !== existing.email) {
        const dup = await prisma.user.findUnique({ where: { email: normalized } });
        if (dup) {
          return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
        }
        data.email = normalized;
      }
    }
    if (parsed.data.designation !== undefined) data.designation = parsed.data.designation;
    if (parsed.data.joiningDate !== undefined) {
      data.joiningDate = parseDateOnlyToUTC(parsed.data.joiningDate);
    }
    if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data,
        select: {
          id: true,
          name: true,
          email: true,
          employeeCode: true,
          designation: true,
          joiningDate: true,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: admin.userId,
          action: 'UPDATE_EMPLOYEE',
          entityType: 'User',
          entityId: id,
          oldValues: {
            name: existing.name,
            email: existing.email,
            designation: existing.designation,
            isActive: existing.isActive,
          },
          newValues: data as Record<string, string | boolean>,
        },
      });

      return user;
    });

    return NextResponse.json({
      employee: {
        ...updated,
        joiningDate: updated.joiningDate.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    console.error('PATCH /api/admin/employees/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
