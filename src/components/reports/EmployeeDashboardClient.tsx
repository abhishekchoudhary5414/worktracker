'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import {
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Hourglass,
  Layers,
  LoaderCircle,
  Plus,
  Send,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { DailySlotView, DocumentAttachment } from '@/types';
import {
  addDaysToDateString,
  format24hTo12h,
  formatDisplayDate,
  formatISTTime,
  formatSlotRange,
  getISTDateString,
} from '@/lib/utils/timezone';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastProvider';
import { compressFileForUpload } from '@/lib/utils/compress';
import styles from './EmployeeDashboard.module.css';

const TOTAL_SLOTS = 8;
const FIRST_HOUR = 11;
const LAST_HOUR = 19;
const DURATION_OPTIONS = Array.from({ length: TOTAL_SLOTS }, (_, i) => i + 1);
const PLACEHOLDERS = Array.from({ length: TOTAL_SLOTS }, (_, i) => i);

const hourOf = (time: string) => Number(time.split(':')[0]);
const toTime = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

interface TimeRange {
  start: string;
  end: string;
  hours: number;
}

interface FormState {
  slotId: number;
  project: string;
  description: string;
  notes: string;
}

const EMPTY_FORM: FormState = { slotId: 1, project: '', description: '', notes: '' };
const DEFAULT_TIME: TimeRange = { start: '11:00', end: '12:00', hours: 1 };

async function sendJson(url: string, method: 'POST' | 'PATCH', body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, error: (data.error as string | undefined) ?? '' };
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function slotTone(item: DailySlotView) {
  if (item.report) return styles.slotDone;
  if (item.status === 'IN_PROGRESS') return styles.slotCurrent;
  return '';
}

export function EmployeeDashboardClient() {
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => getISTDateString());
  const [dailySlots, setDailySlots] = useState<DailySlotView[]>([]);
  const [isHolidayOrOff, setIsHolidayOrOff] = useState(false);
  const [holidayName, setHolidayName] = useState<string | null>(null);
  const [allowEditing, setAllowEditing] = useState(true);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [time, setTime] = useState<TimeRange>(DEFAULT_TIME);
  const [documents, setDocuments] = useState<DocumentAttachment[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchDaily = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/work-reports?mode=daily&date=${selectedDate}`);
      const data = await res.json();
      if (!res.ok) throw new Error('Request failed');
      setDailySlots(data.dailySlots || []);
      setIsHolidayOrOff(Boolean(data.isHolidayOrOff));
      setHolidayName(data.holidayName || null);
      setAllowEditing(data.allowReportEditing ?? true);
    } catch {
      showToast('Failed to load daily slots', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, showToast]);

  useEffect(() => {
    fetchDaily();
  }, [fetchDaily]);

  const { submittedCount, pendingCount, completionPct, latestReport, currentSlot } = useMemo(() => {
    const reports = dailySlots.flatMap((s) => (s.report ? [s.report] : []));
    const submitted = reports.length;
    return {
      submittedCount: submitted,
      pendingCount: isHolidayOrOff ? 0 : Math.max(0, TOTAL_SLOTS - submitted),
      completionPct: Math.round((submitted / TOTAL_SLOTS) * 100),
      latestReport: reports.reduce<(typeof reports)[number] | undefined>(
        (latest, r) => (!latest || r.submittedAt > latest.submittedAt ? r : latest),
        undefined,
      ),
      currentSlot: dailySlots.find((s) => s.status === 'IN_PROGRESS'),
    };
  }, [dailySlots, isHolidayOrOff]);

  const locked = Boolean(editingReportId) && !allowEditing;
  const selectedSlot = dailySlots.find((s) => s.slot.id === form.slotId)?.slot;

  const getAutoFilledSlotIds = (hours: number, selectedEnd: string) => {
    const endHour = hourOf(selectedEnd);
    const startHour = endHour - hours;
    return dailySlots
      .filter((s) => hourOf(s.slot.startTime) >= startHour && hourOf(s.slot.endTime) <= endHour)
      .map((s) => s.slot.id);
  };

  const autoFilledSlotIds = editingReportId
    ? [form.slotId]
    : getAutoFilledSlotIds(time.hours, time.end);

  const patchForm = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const applyTime = (next: TimeRange) => {
    setTime(next);
    const [firstId] = getAutoFilledSlotIds(next.hours, next.end);
    if (firstId !== undefined) patchForm({ slotId: firstId });
  };

  const handleStartOrDurationChange = (start: string, hours: number) => {
    const startH = hourOf(start);
    const endH = Math.min(LAST_HOUR, startH + hours);
    applyTime({ start, end: toTime(endH), hours: Math.max(1, endH - startH) });
  };

  const handleEndTimeChange = (end: string) => {
    const endH = hourOf(end);
    let startH = hourOf(time.start);
    if (startH >= endH) startH = Math.max(FIRST_HOUR, endH - 1);
    applyTime({ start: toTime(startH), end, hours: Math.max(1, endH - startH) });
  };

  const openModal = (slotView?: DailySlotView) => {
    const report = slotView?.report;
    if (report) {
      setEditingReportId(report.id);
      setForm({
        slotId: slotView.slot.id,
        project: report.projectName || '',
        description: report.workDescription,
        notes: report.additionalNotes || '',
      });
      setDocuments(
        Array.isArray(report.documents)
          ? report.documents
          : report.documentUrl
            ? [{ url: report.documentUrl, name: report.documentName || 'Document' }]
            : [],
      );
    } else {
      const target =
        slotView?.slot ?? dailySlots.find((s) => !s.report)?.slot ?? dailySlots[0]?.slot;
      setEditingReportId(null);
      setForm({ ...EMPTY_FORM, slotId: target?.id ?? 1 });
      setTime({
        start: target?.startTime ?? DEFAULT_TIME.start,
        end: target?.endTime ?? DEFAULT_TIME.end,
        hours: 1,
      });
      setDocuments([]);
    }
    setModalOpen(true);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files = Array.from(input.files || []);
    if (files.length === 0) return;
    setUploadingDoc(true);
    try {
      const uploaded: DocumentAttachment[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', await compressFileForUpload(file));
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (res.ok) uploaded.push({ url: data.url, name: data.name });
        else showToast(data.error || `Failed to upload ${file.name}`, 'error');
      }
      if (uploaded.length > 0) {
        setDocuments((prev) => [...prev, ...uploaded]);
        showToast(`${uploaded.length} file(s) uploaded to Google Drive`, 'success');
      }
    } catch {
      showToast('Upload failed', 'error');
    } finally {
      setUploadingDoc(false);
      input.value = '';
    }
  };

  const removeDocument = (index: number) => {
    showToast(`Removed ${documents[index].name}`, 'info');
    setDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      projectName: form.project || null,
      workDescription: form.description,
      additionalNotes: form.notes || null,
      documentUrl: documents[0]?.url ?? null,
      documentName: documents[0]?.name ?? null,
      documents,
    };

    try {
      if (editingReportId) {
        const { ok, error } = await sendJson(`/api/work-reports/${editingReportId}`, 'PATCH', payload);
        if (!ok) {
          showToast(error || 'Failed to update work report', 'error');
          return;
        }
        showToast('Work report updated', 'success');
      } else {
        const targetIds = autoFilledSlotIds.length > 0 ? autoFilledSlotIds : [form.slotId];
        const results = await Promise.all(
          targetIds.map((workSlotId) =>
            sendJson('/api/work-reports', 'POST', { ...payload, workDate: selectedDate, workSlotId }),
          ),
        );
        const successCount = results.filter((r) => r.ok).length;
        if (successCount === 0) {
          showToast(results.find((r) => r.error)?.error || 'Failed to save work report', 'error');
          return;
        }
        showToast(
          successCount > 1
            ? `Task logged across ${successCount} hourly slots`
            : 'Hourly work report submitted',
          'success',
        );
      }
      setModalOpen(false);
      fetchDaily();
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = [
    { id: 'submitted', label: 'Submitted', value: `${submittedCount} / ${TOTAL_SLOTS}`, icon: FileText },
    { id: 'pending', label: 'Pending', value: pendingCount, icon: Hourglass },
    {
      id: 'last',
      label: 'Last submission',
      value: latestReport ? formatISTTime(latestReport.submittedAt) : '—',
      icon: Clock,
    },
  ];

  return (
    <div className={styles.root}>
      <div className={styles.topBar}>
        <div className={styles.dateNav} role="group" aria-label="Choose date">
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            className={styles.dateInput}
            aria-label="Work date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          />
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, 1))}
            aria-label="Next day"
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            className={styles.todayBtn}
            onClick={() => setSelectedDate(getISTDateString())}
          >
            Today
          </button>
        </div>

        <button type="button" className={styles.primaryBtn} onClick={() => openModal()}>
          <Plus size={18} />
          <span>Add hourly report</span>
        </button>
      </div>

      <section className={styles.hero} aria-label="Daily progress">
        <div className={styles.heroMain}>
          <p className={styles.heroLabel}>{formatDisplayDate(selectedDate)}</p>
          <p className={styles.heroValue}>{completionPct}%</p>
          <p className={styles.heroSub}>
            {submittedCount} of {TOTAL_SLOTS} hourly reports submitted
          </p>
        </div>

        <ol className={styles.tracker} aria-label="Hourly slot progress">
          {dailySlots.map((item) => (
            <li
              key={item.slot.id}
              className={`${styles.segment} ${item.report
                  ? styles.segmentDone
                  : item.status === 'IN_PROGRESS'
                    ? styles.segmentCurrent
                    : ''
                }`}
              title={`${formatSlotRange(item.slot.startTime, item.slot.endTime)}${item.report ? ' · Submitted' : ''
                }`}
            >
              <span className={styles.srOnly}>
                {formatSlotRange(item.slot.startTime, item.slot.endTime)}
                {item.report ? ', submitted' : ', not submitted'}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className={styles.statsGrid}>
        {stats.map(({ id, label, value, icon: Icon }) => (
          <div key={id} className={styles.statCard}>
            <span className={styles.statIcon}>
              <Icon size={18} />
            </span>
            <div className={styles.statText}>
              <span className={styles.statLabel}>{label}</span>
              <span className={styles.statValue}>{value}</span>
            </div>
          </div>
        ))}
      </div>

      {currentSlot && (
        <div className={styles.banner}>
          <span className={styles.bannerIcon}>
            <Timer size={20} />
          </span>
          <div className={styles.bannerText}>
            <strong>
              Current slot: {formatSlotRange(currentSlot.slot.startTime, currentSlot.slot.endTime)}
            </strong>
            <span>
              {currentSlot.report
                ? 'Report submitted for the current hour.'
                : 'Log what you completed this hour.'}
            </span>
          </div>
          {!currentSlot.report && (
            <button type="button" className={styles.primaryBtn} onClick={() => openModal(currentSlot)}>
              Log current hour
            </button>
          )}
        </div>
      )}

      {isHolidayOrOff && (
        <div className={styles.notice} role="status">
          <CalendarOff size={18} />
          <span>
            {formatDisplayDate(selectedDate)} is{' '}
            {holidayName ? `a company holiday (${holidayName})` : 'a weekly off day'}.
          </span>
        </div>
      )}

      <div className={styles.slotsGrid} aria-busy={loading}>
        {loading
          ? PLACEHOLDERS.map((n) => (
            <div key={n} className={styles.skeletonCard}>
              <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
              <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
              <div className={`${styles.skeleton} ${styles.skeletonMedium}`} />
            </div>
          ))
          : dailySlots.map((item) => (
            <button
              key={item.slot.id}
              type="button"
              className={`${styles.slotCard} ${slotTone(item)}`}
              onClick={() => openModal(item)}
            >
              <span className={styles.slotTop}>
                <span className={styles.slotNumber}>Slot {item.slot.slotNumber}</span>
                <StatusBadge status={item.status} />
              </span>
              <span className={styles.slotTime}>
                {formatSlotRange(item.slot.startTime, item.slot.endTime)}
              </span>
              <span className={styles.slotDesc}>
                {item.report ? item.report.workDescription : 'No report yet. Select to add one.'}
              </span>
              <span className={styles.slotFooter}>
                <span className={styles.slotProject}>{item.report?.projectName || 'No project'}</span>
                <span>{item.report ? formatISTTime(item.report.submittedAt) : 'Add report'}</span>
              </span>
            </button>
          ))}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingReportId ? 'Edit hourly work report' : 'Add hourly work report'}
      >
        <form className={styles.modalForm} onSubmit={handleSubmit}>
          <div className={styles.summary}>
            <span>
              <CalendarDays size={16} />
              {formatDisplayDate(selectedDate)}
            </span>
            {selectedSlot && (
              <span>
                <Clock size={16} />
                {format24hTo12h(selectedSlot.startTime)} – {format24hTo12h(selectedSlot.endTime)}
              </span>
            )}
          </div>

          {!editingReportId && (
            <div className={styles.row3}>
              <Field id="task-start" label="Start time">
                <select
                  id="task-start"
                  className={styles.control}
                  value={time.start}
                  onChange={(e) => handleStartOrDurationChange(e.target.value, time.hours)}
                >
                  {dailySlots.map((s) => (
                    <option key={s.slot.id} value={s.slot.startTime}>
                      {format24hTo12h(s.slot.startTime)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="task-end" label="End time">
                <select
                  id="task-end"
                  className={styles.control}
                  value={time.end}
                  onChange={(e) => handleEndTimeChange(e.target.value)}
                >
                  {dailySlots.map((s) => (
                    <option key={s.slot.id} value={s.slot.endTime}>
                      {format24hTo12h(s.slot.endTime)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="task-hours" label="Hours worked">
                <select
                  id="task-hours"
                  className={styles.control}
                  value={time.hours}
                  onChange={(e) => handleStartOrDurationChange(time.start, Number(e.target.value))}
                >
                  {DURATION_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h} {h === 1 ? 'hour' : 'hours'}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}

          <Field id="task-slot" label="Hourly time slot">
            <select
              id="task-slot"
              className={styles.control}
              value={form.slotId}
              onChange={(e) => patchForm({ slotId: Number(e.target.value) })}
              disabled={Boolean(editingReportId)}
            >
              {dailySlots.map((s) => (
                <option key={s.slot.id} value={s.slot.id}>
                  Slot {s.slot.slotNumber}: {formatSlotRange(s.slot.startTime, s.slot.endTime)}
                </option>
              ))}
            </select>
          </Field>

          {!editingReportId && autoFilledSlotIds.length > 1 && (
            <div className={styles.autoFill}>
              <Layers size={16} />
              <span>
                This report will be saved to slots{' '}
                {autoFilledSlotIds
                  .map((id) => dailySlots.find((d) => d.slot.id === id)?.slot.slotNumber ?? id)
                  .map((n) => `#${n}`)
                  .join(', ')}
                .
              </span>
            </div>
          )}

          <Field id="task-project" label="Project name (optional)">
            <input
              id="task-project"
              type="text"
              className={styles.control}
              placeholder="e.g. Company website"
              value={form.project}
              onChange={(e) => patchForm({ project: e.target.value })}
              disabled={locked}
            />
          </Field>

          <Field id="task-description" label="Work description *">
            <textarea
              id="task-description"
              className={styles.control}
              rows={4}
              placeholder="Describe what you accomplished this hour"
              value={form.description}
              onChange={(e) => patchForm({ description: e.target.value })}
              required
              minLength={3}
              disabled={locked}
            />
          </Field>

          <Field id="task-notes" label="Additional notes (optional)">
            <textarea
              id="task-notes"
              className={styles.control}
              rows={2}
              placeholder="Blockers, dependencies or notes"
              value={form.notes}
              onChange={(e) => patchForm({ notes: e.target.value })}
              disabled={locked}
            />
          </Field>

          <div className={styles.field}>
            <span className={styles.label}>Attachments (images or PDF)</span>
            <label className={`${styles.upload} ${uploadingDoc || locked ? styles.uploadDisabled : ''}`}>
              {uploadingDoc ? (
                <LoaderCircle size={18} className={styles.spin} />
              ) : (
                <Upload size={18} />
              )}
              <span>{uploadingDoc ? 'Compressing and uploading…' : 'Choose files to upload'}</span>
              <input
                type="file"
                multiple
                accept="image/*,application/pdf"
                className={styles.srOnly}
                onChange={handleFileChange}
                disabled={uploadingDoc || locked}
              />
            </label>

            {documents.length > 0 && (
              <ul className={styles.docs}>
                {documents.map((doc, idx) => (
                  <li key={`${doc.url}-${idx}`} className={styles.doc}>
                    <FileText size={16} />
                    <span className={styles.docName}>{doc.name}</span>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.docBtn}
                      aria-label={`View ${doc.name}`}
                    >
                      <ExternalLink size={16} />
                    </a>
                    {!locked && (
                      <button
                        type="button"
                        className={`${styles.docBtn} ${styles.docRemove}`}
                        aria-label={`Remove ${doc.name}`}
                        onClick={() => removeDocument(idx)}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.secondaryBtn} onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            {!locked && (
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>
                {submitting ? <LoaderCircle size={16} className={styles.spin} /> : <Send size={16} />}
                <span>{submitting ? 'Saving…' : 'Save report'}</span>
              </button>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}