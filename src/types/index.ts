export type Role = 'ADMIN' | 'EMPLOYEE';

export type SlotStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'MISSED'
  | 'LATE_SUBMITTED'
  | 'HOLIDAY';

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: Role;
  employeeCode: string;
  designation: string;
}

export interface WorkSlotDTO {
  id: number;
  slotNumber: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isActive: boolean;
}

export interface DocumentAttachment {
  url: string;
  name: string;
}

export interface WorkReportDTO {
  id: string;
  employeeId: string;
  workDate: string; // YYYY-MM-DD
  workSlotId: number;
  projectName: string | null;
  workDescription: string;
  additionalNotes: string | null;
  documentUrl: string | null;
  documentName: string | null;
  documents?: DocumentAttachment[] | null;
  submittedAt: string;
  updatedAt: string;
  isLate: boolean;
  workSlot?: WorkSlotDTO;
  employee?: {
    id: string;
    name: string;
    email: string;
    employeeCode: string;
    designation: string;
    isActive: boolean;
  };
}

export interface DailySlotView {
  slot: WorkSlotDTO;
  report: WorkReportDTO | null;
  status: SlotStatus;
}

export interface EmployeeSummaryDTO {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  designation: string;
  joiningDate: string;
  isActive: boolean;
  submittedToday?: number;
  lastSubmission?: string | null;
}

export interface WorkdaySettingsDTO {
  id: number;
  companyName: string;
  dateFormat: string;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  timezone: string;
  allowLateSubmissions: boolean;
  allowPreviousDateReports: boolean;
  allowReportEditing: boolean;
  lateSubmissionDeadlineHours: number;
  weeklyOffDays: number[];
}

export interface HolidayDTO {
  id: string;
  holidayName: string;
  holidayDate: string; // YYYY-MM-DD
  description: string | null;
}
