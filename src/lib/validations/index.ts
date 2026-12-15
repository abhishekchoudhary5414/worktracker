import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Please enter a valid email address'),
  employeeCode: z
    .string()
    .trim()
    .min(2, 'Employee ID must be at least 2 characters')
    .max(30),
  designation: z.string().trim().min(2, 'Designation is required'),
  joiningDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Joining date must be YYYY-MM-DD'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  isActive: z.boolean().optional().default(true),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  designation: z.string().trim().min(2).optional(),
  joiningDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  isActive: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

export const createWorkReportSchema = z.object({
  workDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Work date must be YYYY-MM-DD'),
  workSlotId: z.number().int().min(1).max(8),
  projectName: z.string().trim().max(120).optional().nullable(),
  workDescription: z
    .string()
    .trim()
    .min(3, 'Work description must be at least 3 characters')
    .max(2000),
  additionalNotes: z.string().trim().max(1000).optional().nullable(),
  documentUrl: z.string().url().optional().nullable(),
  documentName: z.string().trim().max(255).optional().nullable(),
  documents: z
    .array(z.object({ url: z.string().url(), name: z.string().trim().max(255) }))
    .optional()
    .nullable(),
});

export const updateWorkReportSchema = z.object({
  projectName: z.string().trim().max(120).optional().nullable(),
  workDescription: z
    .string()
    .trim()
    .min(3, 'Work description must be at least 3 characters')
    .max(2000),
  additionalNotes: z.string().trim().max(1000).optional().nullable(),
  documentUrl: z.string().url().optional().nullable(),
  documentName: z.string().trim().max(255).optional().nullable(),
  documents: z
    .array(z.object({ url: z.string().url(), name: z.string().trim().max(255) }))
    .optional()
    .nullable(),
});

export const holidaySchema = z.object({
  holidayName: z.string().trim().min(2, 'Holiday name is required').max(120),
  holidayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Holiday date must be YYYY-MM-DD'),
  description: z.string().trim().max(500).optional().nullable(),
});

export const settingsSchema = z.object({
  companyName: z.string().trim().min(2).max(120).optional(),
  dateFormat: z.string().trim().min(2).max(40).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  slotDurationMinutes: z.number().int().min(15).max(240).optional(),
  timezone: z.string().trim().min(2).optional(),
  allowLateSubmissions: z.boolean().optional(),
  allowPreviousDateReports: z.boolean().optional(),
  allowReportEditing: z.boolean().optional(),
  lateSubmissionDeadlineHours: z.number().int().min(1).max(168).optional(),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).optional(),
});
