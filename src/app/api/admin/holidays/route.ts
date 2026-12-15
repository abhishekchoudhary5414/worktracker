import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth/session';
import { holidaySchema } from '@/lib/validations';
import { parseDateOnlyToUTC } from '@/lib/utils/timezone';

export async function GET() {
  try {
    await requireAdmin();
    const holidays = await prisma.holiday.findMany({
      orderBy: { holidayDate: 'asc' },
    });
    return NextResponse.json({
      items: holidays.map((h) => ({
        id: h.id,
        holidayName: h.holidayName,
        holidayDate: h.holidayDate.toISOString().slice(0, 10),
        description: h.description,
      })),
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

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = holidaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const dateUTC = parseDateOnlyToUTC(parsed.data.holidayDate);
    const existing = await prisma.holiday.findUnique({
      where: { holidayDate: dateUTC },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'A holiday already exists on this date' },
        { status: 409 }
      );
    }

    const created = await prisma.holiday.create({
      data: {
        holidayName: parsed.data.holidayName,
        holidayDate: dateUTC,
        description: parsed.data.description || null,
      },
    });

    return NextResponse.json(
      {
        holiday: {
          id: created.id,
          holidayName: created.holidayName,
          holidayDate: created.holidayDate.toISOString().slice(0, 10),
          description: created.description,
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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
