import { PrismaClient, Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const STANDARD_SLOTS = [
  { slotNumber: 1, startTime: '11:00', endTime: '12:00', durationMinutes: 60 },
  { slotNumber: 2, startTime: '12:00', endTime: '13:00', durationMinutes: 60 },
  { slotNumber: 3, startTime: '13:00', endTime: '14:00', durationMinutes: 60 },
  { slotNumber: 4, startTime: '14:00', endTime: '15:00', durationMinutes: 60 },
  { slotNumber: 5, startTime: '15:00', endTime: '16:00', durationMinutes: 60 },
  { slotNumber: 6, startTime: '16:00', endTime: '17:00', durationMinutes: 60 },
  { slotNumber: 7, startTime: '17:00', endTime: '18:00', durationMinutes: 60 },
  { slotNumber: 8, startTime: '18:00', endTime: '19:00', durationMinutes: 60 },
];

async function main() {
  for (const slot of STANDARD_SLOTS) {
    await prisma.workSlot.upsert({
      where: { slotNumber: slot.slotNumber },
      update: {
        startTime: slot.startTime,
        endTime: slot.endTime,
        durationMinutes: slot.durationMinutes,
        isActive: true,
      },
      create: slot,
    });
  }

  await prisma.workdaySettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      companyName: 'Employee Worklog',
      dateFormat: 'DD MMM YYYY',
      startTime: '11:00',
      endTime: '19:00',
      slotDurationMinutes: 60,
      timezone: 'Asia/Kolkata',
      allowLateSubmissions: true,
      allowPreviousDateReports: true,
      allowReportEditing: true,
      lateSubmissionDeadlineHours: 24,
      weeklyOffDays: [0],
    },
  });

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@worklog.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'System Admin',
      email: adminEmail,
      employeeCode: 'ADM-001',
      passwordHash,
      role: Role.ADMIN,
      designation: 'Administrator',
      joiningDate: new Date('2026-01-01T00:00:00.000Z'),
      isActive: true,
    },
  });

  console.log('Seed completed: 8 work slots, default settings, and admin user.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
