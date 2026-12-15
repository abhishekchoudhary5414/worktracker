'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { WorkReportDTO } from '@/types';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatISTTime,
  formatSlotRange,
  getISTDateString,
} from '@/lib/utils/timezone';

export function EmployeeHistoryClient() {
  const today = getISTDateString();
  const [from, setFrom] = useState(addDaysToDateString(today, -30));
  const [to, setTo] = useState(today);
  const [project, setProject] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<WorkReportDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        mode: 'history',
        page: String(page),
        limit: '20',
      });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (project) params.set('project', project);

      const res = await fetch(`/api/work-reports?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [from, to, project, page]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const applyQuick = (daysBack: number) => {
    setFrom(addDaysToDateString(today, -daysBack));
    setTo(today);
    setPage(1);
  };

  return (
    <div>
      <div
        className="card"
        style={{
          padding: 16,
          marginBottom: 20,
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => applyQuick(0)}
        >
          Today
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            const y = addDaysToDateString(today, -1);
            setFrom(y);
            setTo(y);
            setPage(1);
          }}
        >
          Yesterday
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => applyQuick(7)}
        >
          Last 7 Days
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => applyQuick(30)}
        >
          Last 30 Days
        </button>

        <input
          type="date"
          className="input-field"
          style={{ width: 'auto' }}
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
        />
        <input
          type="date"
          className="input-field"
          style={{ width: 'auto' }}
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
        />
        <input
          type="text"
          className="input-field"
          style={{ maxWidth: 200 }}
          placeholder="Filter by project..."
          value={project}
          onChange={(e) => {
            setProject(e.target.value);
            setPage(1);
          }}
        />
      </div>

      <div className="card">
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            Loading work history...
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No work reports found</div>
            <p>Try expanding your date range or clearing filters.</p>
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Time Slot</th>
                    <th>Project</th>
                    <th>Work Description</th>
                    <th>Submitted At</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDisplayDate(item.workDate)}</td>
                      <td>
                        {item.workSlot
                          ? formatSlotRange(
                              item.workSlot.startTime,
                              item.workSlot.endTime
                            )
                          : `Slot ${item.workSlotId}`}
                      </td>
                      <td>{item.projectName || '—'}</td>
                      <td style={{ maxWidth: 360 }}>{item.workDescription}</td>
                      <td>
                        <span>{formatISTTime(item.submittedAt)}</span>
                        {item.isLate && (
                          <span
                            className="badge badge-warning"
                            style={{ marginLeft: 8 }}
                          >
                            Late
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderTop: '1px solid var(--border)',
                fontSize: '0.8125rem',
                color: 'var(--muted)',
              }}
            >
              <span>
                Page {page} of {totalPages} ({total} reports)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
