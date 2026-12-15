import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';
import { createEmployeeSchema } from '@/lib/validations';
import { getISTDateString, parseDateOnlyToUTC } from '@/lib/utils/timezone';

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search')?.trim() || '';
    const status = searchParams.get('status') || 'all'; // all | active | inactive
    const sortBy = searchParams.get('sortBy') || 'name'; // name | joiningDate
    const sortOrder = searchParams.get('sortOrder') === 'desc' ? 'desc' : 'asc';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 20)));

    const where: Record<string, unknown> = {
      role: 'EMPLOYEE',
    };

    if (status === 'active') where.isActive = true;
    if (status === 'inactive') where.isActive = false;

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const todayUTC = parseDateOnlyToUTC(getISTDateString());

    const [total, employees] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy:
          sortBy === 'joiningDate'
            ? { joiningDate: sortOrder }
            : { name: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          employeeCode: true,
          designation: true,
          joiningDate: true,
          isActive: true,
          createdAt: true,
          workReports: {
            where: { workDate: todayUTC },
            select: { id: true, submittedAt: true },
            orderBy: { submittedAt: 'desc' },
          },
        },
      }),
    ]);

    const items = employees.map((emp) => ({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      employeeCode: emp.employeeCode,
      designation: emp.designation,
      joiningDate: emp.joiningDate.toISOString().slice(0, 10),
      isActive: emp.isActive,
      submittedToday: emp.workReports.length,
      lastSubmission: emp.workReports[0]?.submittedAt.toISOString() ?? null,
    }));

    return NextResponse.json({
      items,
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
    console.error('GET /api/admin/employees error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = createEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const { name, email, employeeCode, designation, joiningDate, password, isActive } =
      parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { employeeCode }],
      },
    });

    if (existing) {
      const field =
        existing.email === normalizedEmail ? 'Email' : 'Employee ID';
      return NextResponse.json(
        { error: `${field} is already in use` },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email: normalizedEmail,
          employeeCode,
          passwordHash,
          role: 'EMPLOYEE',
          designation,
          joiningDate: parseDateOnlyToUTC(joiningDate),
          isActive,
        },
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
          action: 'CREATE_EMPLOYEE',
          entityType: 'User',
          entityId: user.id,
          newValues: {
            name: user.name,
            email: user.email,
            employeeCode: user.employeeCode,
            designation: user.designation,
          },
        },
      });

      return user;
    });

    return NextResponse.json(
      {
        employee: {
          ...created,
          joiningDate: created.joiningDate.toISOString().slice(0, 10),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    console.error('POST /api/admin/employees error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
