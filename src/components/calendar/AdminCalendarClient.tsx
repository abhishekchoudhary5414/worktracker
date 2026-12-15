'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { HolidayDTO } from '@/types';
import { formatDisplayDate } from '@/lib/utils/timezone';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastProvider';

export function AdminCalendarClient() {
  const { showToast } = useToast();
  const [holidays, setHolidays] = useState<HolidayDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchHolidays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/holidays');
      const data = await res.json();
      if (res.ok) setHolidays(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holidayName: name,
          holidayDate: date,
          description: description || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to add holiday', 'error');
      } else {
        showToast('Holiday added', 'success');
        setModalOpen(false);
        setName('');
        setDate('');
        setDescription('');
        fetchHolidays();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/holidays/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Holiday removed', 'success');
      fetchHolidays();
    } else {
      showToast('Failed to remove holiday', 'error');
    }
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <p style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>
          On company holidays and weekly off days, employees are not marked incomplete.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setModalOpen(true)}
        >
          <AddIcon fontSize="small" />
          <span>Add Holiday</span>
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            Loading holidays...
          </div>
        ) : holidays.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No company holidays configured</div>
            <p>Add holidays to exclude those dates from hourly reporting expectations.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Holiday Name</th>
                  <th>Description</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {holidays.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <strong>{formatDisplayDate(h.holidayDate)}</strong>
                    </td>
                    <td>{h.holidayName}</td>
                    <td style={{ color: 'var(--muted)' }}>{h.description || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleDelete(h.id)}
                      >
                        <DeleteIcon fontSize="small" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Company Holiday"
      >
        <form
          onSubmit={handleAdd}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div className="form-group">
            <label className="form-label">Holiday Name</label>
            <input
              type="text"
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Holiday Date</label>
            <input
              type="date"
              className="input-field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description (Optional)</label>
            <textarea
              className="textarea-field"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Saving...' : 'Save Holiday'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
