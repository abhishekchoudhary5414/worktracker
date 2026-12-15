'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CalendarCheck,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  UserRound,
  Users,
  X,
} from 'lucide-react';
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
import { useToast } from '@/components/common/ToastProvider';
import styles from './AdminDailyReports.module.css';

const DAILY_SLOTS = 8;
const SKELETON_ROWS = [0, 1, 2, 3];

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  designation: string;
  isActive: boolean;
}

type Report = NonNullable<DailySlotView['report']>;
type Tone = 'done' | 'missed' | 'pending' | 'idle';

const TONE_LABEL: Record<Tone, string> = {
  done: 'Submitted',
  missed: 'Missed',
  pending: 'Pending',
  idle: 'Upcoming',
};

const getTone = (item: DailySlotView): Tone => {
  if (item.report) return 'done';
  if (item.status === 'MISSED') return 'missed';
  if (item.status === 'PENDING' || item.status === 'IN_PROGRESS') return 'pending';
  return 'idle';
};

const getDocs = (report: Report | null): DocumentAttachment[] => {
  if (!report) return [];
  if (Array.isArray(report.documents)) return report.documents;
  if (report.documentUrl) {
    return [{ url: report.documentUrl, name: report.documentName || 'Document' }];
  }
  return [];
};

export function AdminDailyReportsClient() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();

  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState(searchParams.get('employeeId') || '');
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || getISTDateString());
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null);
  const [dailySlots, setDailySlots] = useState<DailySlotView[]>([]);
  const [holiday, setHoliday] = useState<{ off: boolean; name: string | null }>({
    off: false,
    name: null,
  });
  const [loading, setLoading] = useState(true);
  const [previewDocs, setPreviewDocs] = useState<DocumentAttachment[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ mode: 'daily', date: selectedDate });
        if (selectedEmpId) params.set('employeeId', selectedEmpId);
        const res = await fetch(`/api/admin/reports?${params}`, { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setEmployees(data.employees ?? []);
        setSelectedEmployee(data.selectedEmployee ?? null);
        setDailySlots(data.dailySlots ?? []);
        setHoliday({ off: Boolean(data.isHolidayOrOff), name: data.holidayName ?? null });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') showToast('Failed to load daily report', 'error');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [selectedEmpId, selectedDate, showToast]);

  const stats = useMemo(() => {
    const count = (tone: Tone) => dailySlots.filter((s) => getTone(s) === tone).length;
    const submitted = count('done');
    return {
      submitted,
      pending: count('pending'),
      missed: count('missed'),
      completion: Math.round((submitted / DAILY_SLOTS) * 100),
    };
  }, [dailySlots]);

  const openPreview = (docs: DocumentAttachment[]) => {
    setPreviewDocs(docs);
    setPreviewIndex(0);
  };
  const closePreview = () => setPreviewDocs([]);

  const activeDoc = previewDocs[previewIndex];

  return (
    <div className={styles.page}>
      {/* Filters */}
      <div className={`card ${styles.filters}`}>
        <div className={styles.field}>
          <label className="form-label" htmlFor="emp-select">
            Employee
          </label>
          <select
            id="emp-select"
            className={`select-field ${styles.employeeSelect}`}
            value={selectedEmployee?.id ?? selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.employeeCode}){!emp.isActive ? ' — Inactive' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.dateNav}>
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${styles.navBtn}`}
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            className={`input-field ${styles.dateInput}`}
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Report date"
          />
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${styles.navBtn}`}
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, 1))}
            aria-label="Next day"
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${styles.todayBtn}`}
            onClick={() => setSelectedDate(getISTDateString())}
          >
            <CalendarCheck size={16} />
            <span>Today</span>
          </button>
        </div>
      </div>

      {/* Employee summary */}
      {selectedEmployee && (
        <section className={`card ${styles.summary}`} aria-label="Daily summary">
          <div className={styles.identity}>
            <span className={styles.avatar}>
              <UserRound size={22} />
            </span>
            <div className={styles.identityText}>
              <h2 className={styles.empName}>
                {selectedEmployee.name}
                <span className={styles.empCode}>{selectedEmployee.employeeCode}</span>
              </h2>
              <p className={styles.empMeta}>
                {selectedEmployee.designation} · {formatDisplayDate(selectedDate)}
              </p>
            </div>
          </div>

          <dl className={styles.stats}>
            <div className={styles.stat} data-tone="done">
              <dt>Submitted</dt>
              <dd>
                {stats.submitted}/{DAILY_SLOTS}
              </dd>
            </div>
            <div className={styles.stat} data-tone="pending">
              <dt>Pending</dt>
              <dd>{stats.pending}</dd>
            </div>
            <div className={styles.stat} data-tone="missed">
              <dt>Missed</dt>
              <dd>{stats.missed}</dd>
            </div>
            <div className={styles.stat} data-tone="total">
              <dt>Completion</dt>
              <dd>{stats.completion}%</dd>
            </div>
          </dl>

          <div className={styles.strip} role="list" aria-label="Slot overview">
            {dailySlots.map((item) => {
              const tone = getTone(item);
              return (
                <span
                  key={item.slot.id}
                  role="listitem"
                  className={styles.stripSeg}
                  data-tone={tone}
                  title={`Slot ${item.slot.slotNumber}: ${TONE_LABEL[tone]}`}
                >
                  {item.slot.slotNumber}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {holiday.off && (
        <div className={styles.holiday} role="status">
          <CalendarOff size={18} />
          <span>
            {formatDisplayDate(selectedDate)} is{' '}
            {holiday.name ? `a company holiday (${holiday.name})` : 'a weekly off day'}.
          </span>
        </div>
      )}

      {/* Slot timeline */}
      <div className={`card ${styles.listCard}`}>
        <div className={styles.listHead} aria-hidden>
          <span>Slot</span>
          <span>Time</span>
          <span>Status</span>
          <span>Project</span>
          <span>Work description</span>
          <span>Notes</span>
          <span>Document</span>
          <span>Submitted</span>
        </div>

        {loading ? (
          <ul className={styles.list} aria-busy="true" aria-label="Loading daily report">
            {SKELETON_ROWS.map((i) => (
              <li key={i} className={styles.skeletonRow} />
            ))}
          </ul>
        ) : dailySlots.length === 0 ? (
          <div className="empty-state">
            <Users size={36} className={styles.emptyIcon} aria-hidden />
            <div className="empty-state-title">No employee selected</div>
            <p>Pick an employee above to see their slots for this day.</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {dailySlots.map((item) => {
              const docs = getDocs(item.report);
              return (
                <li key={item.slot.id} className={styles.row} data-tone={getTone(item)}>
                  <div className={styles.cell} data-label="Slot">
                    <strong className={styles.slotNo}>#{item.slot.slotNumber}</strong>
                  </div>
                  <div className={styles.cell} data-label="Time">
                    {formatSlotRange(item.slot.startTime, item.slot.endTime)}
                  </div>
                  <div className={styles.cell} data-label="Status">
                    <StatusBadge status={item.status} />
                  </div>
                  <div className={styles.cell} data-label="Project">
                    {item.report?.projectName || '—'}
                  </div>
                  <div className={`${styles.cell} ${styles.wide}`} data-label="Work description">
                    {item.report ? (
                      item.report.workDescription
                    ) : (
                      <span className={styles.muted}>No report submitted</span>
                    )}
                  </div>
                  <div className={`${styles.cell} ${styles.wide}`} data-label="Notes">
                    <span className={styles.muted}>{item.report?.additionalNotes || '—'}</span>
                  </div>
                  <div className={styles.cell} data-label="Document">
                    {docs.length === 0 ? (
                      '—'
                    ) : (
                      <button
                        type="button"
                        className={styles.docBtn}
                        onClick={() => openPreview(docs)}
                      >
                        <FileText size={16} />
                        <span>{docs.length > 1 ? `View (${docs.length})` : 'View'}</span>
                      </button>
                    )}
                  </div>
                  <div className={styles.cell} data-label="Submitted">
                    {item.report ? formatISTTime(item.report.submittedAt) : '—'}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Document preview */}
      <Modal
        isOpen={previewDocs.length > 0}
        onClose={closePreview}
        title={activeDoc?.name || 'Document preview'}
        wide
      >
        {activeDoc && (
          <div className={styles.preview}>
            {previewDocs.length > 1 && (
              <div className={styles.docTabs} role="tablist">
                {previewDocs.map((d, idx) => (
                  <button
                    key={`${d.url}-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === previewIndex}
                    className={styles.docTab}
                    onClick={() => setPreviewIndex(idx)}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            )}
            <iframe
              src={activeDoc.url}
              title={activeDoc.name}
              className={styles.frame}
              allow="autoplay"
            />
            <div className={styles.previewFooter}>
              <a
                href={activeDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={16} />
                <span>Open in new tab</span>
              </a>
              <button type="button" className="btn btn-primary btn-sm" onClick={closePreview}>
                <X size={16} />
                <span>Close</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}