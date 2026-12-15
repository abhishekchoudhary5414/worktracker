import { SlotStatus } from '@/types';

export const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns current date/time parts in Asia/Kolkata.
 */
export function getISTParts(date: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(hour),
    minute: Number(map.minute),
    second: Number(map.second),
    dateString: `${map.year}-${map.month}-${map.day}`,
    timeString: `${hour}:${map.minute}`,
  };
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata.
 */
export function getISTDateString(date: Date = new Date()): string {
  return getISTParts(date).dateString;
}

/**
 * Converts a YYYY-MM-DD string to a UTC midnight Date object for PostgreSQL @db.Date.
 */
export function parseDateOnlyToUTC(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Converts a Date (from @db.Date) to YYYY-MM-DD string.
 */
export function dateToYYYYMMDD(date: Date | string): string {
  if (typeof date === 'string') {
    return date.slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Formats a YYYY-MM-DD or Date for display in Asia/Kolkata.
 */
export function formatDisplayDate(date: Date | string): string {
  const dateStr = dateToYYYYMMDD(date);
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(utcDate);
}

/**
 * Formats a TIMESTAMPTZ in Asia/Kolkata (e.g., "06:58 PM").
 */
export function formatISTTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/**
 * Formats a TIMESTAMPTZ in Asia/Kolkata with date and time.
 */
export function formatISTDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/**
 * Converts "11:00" -> "11:00 AM", "13:00" -> "1:00 PM".
 */
export function format24hTo12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${period}`;
}

export function formatSlotRange(startTime: string, endTime: string): string {
  return `${format24hTo12h(startTime)} – ${format24hTo12h(endTime)}`;
}

/**
 * Determines the day of week (0 = Sunday, 6 = Saturday) for a YYYY-MM-DD date.
 */
export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Adds or subtracts days from a YYYY-MM-DD string.
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes the status of a specific hourly slot on a given workDateStr (YYYY-MM-DD).
 * Never marks future slots as MISSED.
 */
export function computeSlotStatus(
  workDateStr: string,
  startTime: string,
  endTime: string,
  report: { isLate: boolean } | null,
  isHolidayOrOff: boolean
): SlotStatus {
  if (report) {
    return report.isLate ? 'LATE_SUBMITTED' : 'SUBMITTED';
  }
  if (isHolidayOrOff) {
    return 'HOLIDAY';
  }

  const now = getISTParts();
  const todayStr = now.dateString;

  if (workDateStr > todayStr) {
    return 'PENDING';
  }
  if (workDateStr < todayStr) {
    return 'MISSED';
  }

  // Same day (today)
  const currentMinutes = now.hour * 60 + now.minute;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMinutes = sh * 60 + sm;
  const endMinutes = eh * 60 + em;

  if (currentMinutes < startMinutes) {
    return 'PENDING';
  }
  if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
    return 'IN_PROGRESS';
  }
  return 'MISSED';
}

/**
 * Checks whether a submission at `submittedAt` for `workDateStr` + `endTime` is late.
 */
export function isSubmissionLate(
  workDateStr: string,
  endTime: string,
  submittedAt: Date = new Date()
): boolean {
  const subParts = getISTParts(submittedAt);
  if (subParts.dateString > workDateStr) {
    return true;
  }
  if (subParts.dateString < workDateStr) {
    return false;
  }
  const subMinutes = subParts.hour * 60 + subParts.minute;
  const [eh, em] = endTime.split(':').map(Number);
  const endMinutes = eh * 60 + em;
  // Allow a 30-minute grace window after slot end, or strictly after slot end?
  // Let's use 30 minutes grace window after slot end, or if submitted on a later date it's definitely late.
  return subMinutes > endMinutes + 30;
}
