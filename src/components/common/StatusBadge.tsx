import React from 'react';
import { SlotStatus } from '@/types';

const STATUS_MAP: Record<SlotStatus, { label: string; className: string }> = {
  SUBMITTED: { label: 'Submitted', className: 'badge badge-success' },
  LATE_SUBMITTED: { label: 'Late Submitted', className: 'badge badge-warning' },
  IN_PROGRESS: { label: 'In Progress', className: 'badge badge-neutral' },
  PENDING: { label: 'Pending', className: 'badge badge-muted' },
  MISSED: { label: 'Missed', className: 'badge badge-danger' },
  HOLIDAY: { label: 'Holiday / Off', className: 'badge badge-muted' },
};

export function StatusBadge({ status }: { status: SlotStatus }) {
  const info = STATUS_MAP[status];
  return <span className={info.className}>{info.label}</span>;
}
