'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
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

export function EmployeeDashboardClient() {
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState<string>(() => getISTDateString());
  const [dailySlots, setDailySlots] = useState<DailySlotView[]>([]);
  const [isHolidayOrOff, setIsHolidayOrOff] = useState(false);
  const [holidayName, setHolidayName] = useState<string | null>(null);
  const [allowEditing, setAllowEditing] = useState(true);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [formSlotId, setFormSlotId] = useState<number>(1);
  const [durationHours, setDurationHours] = useState<number>(1);
  const [startTime, setStartTime] = useState<string>('11:00');
  const [endTime, setEndTime] = useState<string>('12:00');
  const [formProject, setFormProject] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentAttachment[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchDaily = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/work-reports?mode=daily&date=${selectedDate}`);
      const data = await res.json();
      if (res.ok) {
        setDailySlots(data.dailySlots || []);
        setIsHolidayOrOff(Boolean(data.isHolidayOrOff));
        setHolidayName(data.holidayName || null);
        setAllowEditing(data.allowReportEditing ?? true);
      }
    } catch {
      showToast('Failed to load daily slots', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, showToast]);

  useEffect(() => {
    fetchDaily();
  }, [fetchDaily]);

  const submittedCount = dailySlots.filter((s) => s.report !== null).length;
  const pendingCount = isHolidayOrOff ? 0 : Math.max(0, 8 - submittedCount);
  const completionPct = Math.round((submittedCount / 8) * 100);
  const latestReport = dailySlots
    .map((s) => s.report)
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];

  const currentSlot = dailySlots.find((s) => s.status === 'IN_PROGRESS');

  const openAddModal = (slotView?: DailySlotView) => {
    if (slotView?.report) {
      setEditingReportId(slotView.report.id);
      setFormSlotId(slotView.slot.id);
      setFormProject(slotView.report.projectName || '');
      setFormDescription(slotView.report.workDescription);
      setFormNotes(slotView.report.additionalNotes || '');
      setDocumentUrl(slotView.report.documentUrl || null);
      setDocumentName(slotView.report.documentName || null);
      const existingDocs = Array.isArray(slotView.report.documents)
        ? slotView.report.documents
        : slotView.report.documentUrl
        ? [{ url: slotView.report.documentUrl, name: slotView.report.documentName || 'Document' }]
        : [];
      setDocuments(existingDocs);
    } else {
      setEditingReportId(null);
      const targetSlot =
        slotView?.slot ?? dailySlots.find((s) => !s.report)?.slot ?? dailySlots[0]?.slot;
      setFormSlotId(targetSlot?.id ?? 1);
      setDurationHours(1);
      setStartTime(targetSlot?.startTime ?? '11:00');
      setEndTime(targetSlot?.endTime ?? '12:00');
      setFormProject('');
      setFormDescription('');
      setFormNotes('');
      setDocumentUrl(null);
      setDocumentName(null);
      setDocuments([]);
    }
    setModalOpen(true);
  };

  const getAutoFilledSlotIds = (hours: number, selectedEnd: string): number[] => {
    const endHour = Number(selectedEnd.split(':')[0]);
    const startHour = endHour - hours;
    return dailySlots
      .filter((s) => {
        const sStart = Number(s.slot.startTime.split(':')[0]);
        const sEnd = Number(s.slot.endTime.split(':')[0]);
        return sStart >= startHour && sEnd <= endHour;
      })
      .map((s) => s.slot.id);
  };

  const handleStartOrDurationChange = (newStart: string, newHours: number) => {
    const startH = Number(newStart.split(':')[0]);
    const endH = Math.min(19, startH + newHours);
    const clampedHours = Math.max(1, endH - startH);
    const computedEnd = `${String(endH).padStart(2, '0')}:00`;
    setStartTime(newStart);
    setDurationHours(clampedHours);
    setEndTime(computedEnd);
    const ids = getAutoFilledSlotIds(clampedHours, computedEnd);
    if (ids.length > 0) setFormSlotId(ids[0]);
  };

  const handleEndTimeChange = (newEnd: string) => {
    const endH = Number(newEnd.split(':')[0]);
    let startH = Number(startTime.split(':')[0]);
    if (startH >= endH) {
      startH = Math.max(11, endH - 1);
    }
    const newStart = `${String(startH).padStart(2, '0')}:00`;
    const newHours = Math.max(1, endH - startH);
    setStartTime(newStart);
    setEndTime(newEnd);
    setDurationHours(newHours);
    const ids = getAutoFilledSlotIds(newHours, newEnd);
    if (ids.length > 0) setFormSlotId(ids[0]);
  };

  const autoFilledSlotIds = editingReportId
    ? [formSlotId]
    : getAutoFilledSlotIds(durationHours, endTime);

  const selectedSlotObj = dailySlots.find((s) => s.slot.id === formSlotId)?.slot;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingDoc(true);
    try {
      const uploadedList: DocumentAttachment[] = [];
      for (const file of files) {
        const compressed = await compressFileForUpload(file);
        const fd = new FormData();
        fd.append('file', compressed);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || `Failed to upload ${file.name}`, 'error');
        } else {
          uploadedList.push({ url: data.url, name: data.name });
        }
      }
      if (uploadedList.length > 0) {
        const nextDocs = [...documents, ...uploadedList];
        setDocuments(nextDocs);
        setDocumentUrl(nextDocs[0].url);
        setDocumentName(nextDocs[0].name);
        showToast(
          `${uploadedList.length} file(s) uploaded to Google Drive`,
          'success'
        );
      }
    } catch {
      showToast('Upload failed', 'error');
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingReportId) {
        const res = await fetch(`/api/work-reports/${editingReportId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectName: formProject || null,
            workDescription: formDescription,
            additionalNotes: formNotes || null,
            documentUrl: documents[0]?.url || documentUrl,
            documentName: documents[0]?.name || documentName,
            documents,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Failed to update work report', 'error');
        } else {
          showToast('Work report updated', 'success');
          setModalOpen(false);
          fetchDaily();
        }
        return;
      }

      const targetIds =
        autoFilledSlotIds.length > 0 ? autoFilledSlotIds : [formSlotId];

      let successCount = 0;
      let lastError = '';

      for (const slotId of targetIds) {
        const res = await fetch('/api/work-reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workDate: selectedDate,
            workSlotId: slotId,
            projectName: formProject || null,
            workDescription: formDescription,
            additionalNotes: formNotes || null,
            documentUrl: documents[0]?.url || documentUrl,
            documentName: documents[0]?.name || documentName,
            documents,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          successCount += 1;
        } else {
          lastError = data.error || 'Failed to save work report';
        }
      }

      if (successCount > 0) {
        showToast(
          successCount > 1
            ? `Task logged across ${successCount} hourly slots`
            : 'Hourly work report submitted',
          'success'
        );
        setModalOpen(false);
        fetchDaily();
      } else {
        showToast(lastError || 'Failed to save work report', 'error');
      }
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className={styles.topBar}>
        <div className={styles.dateNav}>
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

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => openAddModal()}
        >
          <AddIcon fontSize="small" />
          <span>Add Hourly Work Report</span>
        </button>
      </div>

      <div className={styles.statsGrid}>
        <div className={`card ${styles.statCard}`}>
          <span className={styles.statLabel}>Submitted Reports</span>
          <span className={styles.statValue}>{submittedCount} / 8</span>
        </div>
        <div className={`card ${styles.statCard}`}>
          <span className={styles.statLabel}>Pending Reports</span>
          <span className={styles.statValue}>{pendingCount}</span>
        </div>
        <div className={`card ${styles.statCard}`}>
          <span className={styles.statLabel}>Daily Completion</span>
          <span className={styles.statValue}>{completionPct}%</span>
        </div>
        <div className={`card ${styles.statCard}`}>
          <span className={styles.statLabel}>Last Submission</span>
          <span className={styles.statValue} style={{ fontSize: '1.125rem' }}>
            {latestReport ? formatISTTime(latestReport.submittedAt) : '—'}
          </span>
        </div>
      </div>

      {currentSlot && (
        <div className={styles.currentHourBanner}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AccessTimeIcon color="action" />
            <div>
              <strong>
                Current Slot:{' '}
                {formatSlotRange(currentSlot.slot.startTime, currentSlot.slot.endTime)}
              </strong>
              <div style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>
                {currentSlot.report
                  ? 'Report submitted for the current hour.'
                  : 'Reporting in progress — click to log your completed work.'}
              </div>
            </div>
          </div>
          {!currentSlot.report && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openAddModal(currentSlot)}
            >
              Log Current Hour
            </button>
          )}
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

      {loading ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          Loading hourly slots...
        </div>
      ) : (
        <div className={styles.slotsGrid}>
          {dailySlots.map((item) => (
            <button
              key={item.slot.id}
              type="button"
              className={`card ${styles.slotCard}`}
              onClick={() => openAddModal(item)}
            >
              <div className={styles.slotCardTop}>
                <span className={styles.slotNumber}>Slot {item.slot.slotNumber}</span>
                <StatusBadge status={item.status} />
              </div>
              <div className={styles.slotTime}>
                {formatSlotRange(item.slot.startTime, item.slot.endTime)}
              </div>
              <div className={styles.slotDesc}>
                {item.report
                  ? item.report.workDescription
                  : 'No work report submitted yet. Click to add.'}
              </div>
              <div className={styles.slotFooter}>
                <span>{item.report?.projectName || 'No project'}</span>
                <span>
                  {item.report ? formatISTTime(item.report.submittedAt) : 'Click to log'}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingReportId ? 'Edit Hourly Work Report' : 'Add Hourly Work Report'
        }
      >
        <form className={styles.modalForm} onSubmit={handleSubmit}>
          {!editingReportId && (
            <>
              <div className={styles.row2}>
                <div className="form-group">
                  <label className="form-label">Task Start Time</label>
                  <select
                    className="select-field"
                    value={startTime}
                    onChange={(e) =>
                      handleStartOrDurationChange(e.target.value, durationHours)
                    }
                  >
                    {dailySlots.map((s) => (
                      <option key={s.slot.id} value={s.slot.startTime}>
                        {format24hTo12h(s.slot.startTime)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Task End Time</label>
                  <select
                    className="select-field"
                    value={endTime}
                    onChange={(e) => handleEndTimeChange(e.target.value)}
                  >
                    {dailySlots.map((s) => (
                      <option key={s.slot.id} value={s.slot.endTime}>
                        {format24hTo12h(s.slot.endTime)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">How Much Worked (Hours)</label>
                <select
                  className="select-field"
                  value={durationHours}
                  onChange={(e) =>
                    handleStartOrDurationChange(startTime, Number(e.target.value))
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                    <option key={h} value={h}>
                      {h} {h === 1 ? 'Hour' : 'Hours'}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {!editingReportId && autoFilledSlotIds.length > 0 && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--accent)',
                color: 'var(--primary)',
                fontSize: '0.8125rem',
                fontWeight: 600,
              }}
            >
              Auto-filled Slots:{' '}
              {autoFilledSlotIds
                .map((id) => {
                  const s = dailySlots.find((d) => d.slot.id === id)?.slot;
                  return s
                    ? `#${s.slotNumber} (${formatSlotRange(s.startTime, s.endTime)})`
                    : `#${id}`;
                })
                .join(', ')}
            </div>
          )}

          <div className={styles.row2}>
            <div className="form-group">
              <label className="form-label">Work Date</label>
              <input
                type="text"
                className="input-field"
                value={formatDisplayDate(selectedDate)}
                disabled
              />
            </div>
            <div className="form-group">
              <label className="form-label">Hourly Time Slot</label>
              <select
                className="select-field"
                value={formSlotId}
                onChange={(e) => setFormSlotId(Number(e.target.value))}
                disabled={Boolean(editingReportId)}
              >
                {dailySlots.map((s) => (
                  <option key={s.slot.id} value={s.slot.id}>
                    Slot {s.slot.slotNumber}:{' '}
                    {formatSlotRange(s.slot.startTime, s.slot.endTime)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedSlotObj && (
            <div className={styles.row2}>
              <div className="form-group">
                <label className="form-label">Start Time</label>
                <input
                  type="text"
                  className="input-field"
                  value={format24hTo12h(selectedSlotObj.startTime)}
                  disabled
                />
              </div>
              <div className="form-group">
                <label className="form-label">End Time</label>
                <input
                  type="text"
                  className="input-field"
                  value={format24hTo12h(selectedSlotObj.endTime)}
                  disabled
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Project Name (Optional)</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Company Website"
              value={formProject}
              onChange={(e) => setFormProject(e.target.value)}
              disabled={Boolean(editingReportId) && !allowEditing}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Work Description *</label>
            <textarea
              className="textarea-field"
              rows={4}
              placeholder="Describe what you accomplished during this hour..."
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              required
              minLength={3}
              disabled={Boolean(editingReportId) && !allowEditing}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Additional Notes (Optional)</label>
            <textarea
              className="textarea-field"
              rows={2}
              placeholder="Any blockers, dependencies, or notes..."
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              disabled={Boolean(editingReportId) && !allowEditing}
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Attach Document (Image or PDF — Compressed &amp; Uploaded to Drive)
            </label>
            <input
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="input-field"
              onChange={handleFileChange}
              disabled={uploadingDoc || (Boolean(editingReportId) && !allowEditing)}
            />
            {uploadingDoc && (
              <span style={{ fontSize: '0.8125rem', color: 'var(--primary)' }}>
                Compressing &amp; uploading to Google Drive...
              </span>
            )}
            {documents.length > 0 && !uploadingDoc && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                {documents.map((doc, idx) => (
                  <div
                    key={`${doc.url}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.8125rem',
                      color: 'var(--success)',
                      background: 'var(--background)',
                      padding: '4px 8px',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <span>Attached: <strong>{doc.name}</strong></span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: 'var(--primary)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          textDecoration: 'underline',
                        }}
                      >
                        View
                      </a>
                      {(!editingReportId || allowEditing) && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = documents.filter((_, i) => i !== idx);
                            setDocuments(next);
                            setDocumentUrl(next[0]?.url || null);
                            setDocumentName(next[0]?.name || null);
                            showToast(`Removed ${doc.name}`, 'info');
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--danger)',
                            fontSize: '0.75rem',
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            {(!editingReportId || allowEditing) && (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Saving...' : 'Save Work Report'}
              </button>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
