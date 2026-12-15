'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { DailySlotView, DocumentAttachment } from '@/types';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatISTTime,
  formatSlotRange,
  getISTDateString,
} from '@/lib/utils/timezone';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  designation: string;
  isActive: boolean;
}

export function AdminDailyReportsClient() {
  const searchParams = useSearchParams();
  const initialEmp = searchParams.get('employeeId') || '';
  const initialDate = searchParams.get('date') || getISTDateString();

  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState(initialEmp);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null);
  const [dailySlots, setDailySlots] = useState<DailySlotView[]>([]);
  const [isHolidayOrOff, setIsHolidayOrOff] = useState(false);
  const [holidayName, setHolidayName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewDocs, setPreviewDocs] = useState<DocumentAttachment[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);

  const fetchDaily = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mode: 'daily', date: selectedDate });
      if (selectedEmpId) params.set('employeeId', selectedEmpId);
      const res = await fetch(`/api/admin/reports?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setEmployees(data.employees || []);
        setSelectedEmployee(data.selectedEmployee || null);
        if (!selectedEmpId && data.selectedEmployee?.id) {
          setSelectedEmpId(data.selectedEmployee.id);
        }
        setDailySlots(data.dailySlots || []);
        setIsHolidayOrOff(Boolean(data.isHolidayOrOff));
        setHolidayName(data.holidayName || null);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedEmpId, selectedDate]);

  useEffect(() => {
    fetchDaily();
  }, [fetchDaily]);

  const submittedCount = dailySlots.filter((s) => s.report !== null).length;
  const missedCount = dailySlots.filter((s) => s.status === 'MISSED').length;
  const pendingCount = dailySlots.filter(
    (s) => s.status === 'PENDING' || s.status === 'IN_PROGRESS'
  ).length;
  const completionPct = Math.round((submittedCount / 8) * 100);

  return (
    <div>
      {/* Employee & Date Selector */}
      <div
        className="card"
        style={{
          padding: 16,
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <label className="form-label" htmlFor="emp-select">
            Employee:
          </label>
          <select
            id="emp-select"
            className="select-field"
            style={{ width: 'auto', minWidth: 220 }}
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.employeeCode}) {!emp.isActive ? '— Inactive' : ''}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, -1))}
            aria-label="Previous day"
          >
            <ChevronLeftIcon fontSize="small" />
          </button>
          <input
            type="date"
            className="input-field"
            style={{ width: 'auto' }}
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, 1))}
            aria-label="Next day"
          >
            <ChevronRightIcon fontSize="small" />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSelectedDate(getISTDateString())}
          >
            Today
          </button>
        </div>
      </div>

      {/* Employee Summary */}
      {selectedEmployee && (
        <div
          className="card"
          style={{
            padding: 18,
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700 }}>
              {selectedEmployee.name}{' '}
              <span style={{ fontWeight: 400, color: 'var(--muted)', fontSize: '0.875rem' }}>
                ({selectedEmployee.employeeCode})
              </span>
            </h2>
            <div style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>
              {selectedEmployee.designation} · {formatDisplayDate(selectedDate)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: '0.875rem' }}>
            <div>
              <span style={{ color: 'var(--muted)' }}>Submitted: </span>
              <strong>{submittedCount}/8</strong>
            </div>
            <div>
              <span style={{ color: 'var(--muted)' }}>Pending: </span>
              <strong>{pendingCount}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--muted)' }}>Missed: </span>
              <strong style={{ color: missedCount > 0 ? 'var(--danger)' : 'inherit' }}>
                {missedCount}
              </strong>
            </div>
            <div>
              <span style={{ color: 'var(--muted)' }}>Completion: </span>
              <strong>{completionPct}%</strong>
            </div>
          </div>
        </div>
      )}

      {isHolidayOrOff && (
        <div
          className="card"
          style={{
            padding: '12px 18px',
            marginBottom: 20,
            background: 'var(--accent)',
            color: 'var(--primary)',
            fontWeight: 600,
          }}
        >
          {formatDisplayDate(selectedDate)} is{' '}
          {holidayName ? `a Company Holiday (${holidayName})` : 'a Weekly Off Day'}.
        </div>
      )}

      {/* 8-Slot Hourly Timeline */}
      <div className="card">
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            Loading daily report...
          </div>
        ) : dailySlots.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No employee selected</div>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Slot</th>
                  <th>Time Range</th>
                  <th>Status</th>
                  <th>Project</th>
                  <th>Work Description</th>
                  <th>Notes</th>
                  <th>Document</th>
                  <th>Submitted At</th>
                </tr>
              </thead>
              <tbody>
                {dailySlots.map((item) => (
                  <tr key={item.slot.id}>
                    <td>
                      <strong>#{item.slot.slotNumber}</strong>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatSlotRange(item.slot.startTime, item.slot.endTime)}
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>{item.report?.projectName || '—'}</td>
                    <td style={{ maxWidth: 320 }}>
                      {item.report ? (
                        item.report.workDescription
                      ) : (
                        <span style={{ color: 'var(--muted)' }}>No report submitted</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 200, color: 'var(--muted)' }}>
                      {item.report?.additionalNotes || '—'}
                    </td>
                    <td>
                      {(() => {
                        const docs: DocumentAttachment[] = Array.isArray(
                          item.report?.documents
                        )
                          ? item.report!.documents!
                          : item.report?.documentUrl
                          ? [
                              {
                                url: item.report.documentUrl,
                                name: item.report.documentName || 'Document',
                              },
                            ]
                          : [];
                        if (docs.length === 0) return '—';
                        return (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setPreviewDocs(docs);
                              setPreviewIndex(0);
                            }}
                          >
                            View {docs.length > 1 ? `(${docs.length})` : 'Document'}
                          </button>
                        );
                      })()}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {item.report ? formatISTTime(item.report.submittedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={previewDocs.length > 0}
        onClose={() => setPreviewDocs([])}
        title={previewDocs[previewIndex]?.name || 'Document Preview'}
        wide
      >
        {previewDocs[previewIndex] && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {previewDocs.length > 1 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {previewDocs.map((d, idx) => (
                  <button
                    key={`${d.url}-${idx}`}
                    type="button"
                    className={`btn btn-sm ${
                      idx === previewIndex ? 'btn-primary' : 'btn-secondary'
                    }`}
                    onClick={() => setPreviewIndex(idx)}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            )}
            <iframe
              src={previewDocs[previewIndex].url}
              title={previewDocs[previewIndex].name}
              style={{
                width: '100%',
                height: '65vh',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
              }}
              allow="autoplay"
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <a
                href={previewDocs[previewIndex].url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Open in New Tab
              </a>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setPreviewDocs([])}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
