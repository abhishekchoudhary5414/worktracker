'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FilterX, History, Search, UserRound } from 'lucide-react';
import { WorkReportDTO } from '@/types';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatISTTime,
  formatSlotRange,
  getISTDateString,
} from '@/lib/utils/timezone';
import { useToast } from '@/components/common/ToastProvider';
import styles from './AdminHistory.module.css';

const PAGE_SIZE = 20;
const SKELETON_ROWS = [0, 1, 2, 3, 4];

interface EmpOption {
  id: string;
  name: string;
  employeeCode: string;
}

const getInitials = (name?: string) =>
  (name ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

export function AdminHistoryClient() {
  const { showToast } = useToast();
  const today = getISTDateString();
  const defaultFrom = addDaysToDateString(today, -30);

  const [employees, setEmployees] = useState<EmpOption[]>([]);
  const [employeeId, setEmployeeId] = useState('all');
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(today);
  const [projectInput, setProjectInput] = useState('');
  const [project, setProject] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<WorkReportDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const hasFilters =
    employeeId !== 'all' || from !== defaultFrom || to !== today || projectInput !== '';

  // Employee dropdown options (loaded once).
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/employees?limit=100', { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => setEmployees(d.items ?? []))
      .catch((err) => {
        if (err.name !== 'AbortError') showToast('Failed to load employees', 'error');
      });
    return () => controller.abort();
  }, [showToast]);

  // Debounce the project filter.
  useEffect(() => {
    const timer = setTimeout(() => {
      setProject(projectInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [projectInput]);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          mode: 'history',
          employeeId,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (from) params.set('from', from);
        if (to) params.set('to', to);
        if (project) params.set('project', project);

        const res = await fetch(`/api/admin/reports?${params}`, { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') showToast('Failed to load history', 'error');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [employeeId, from, to, project, page, showToast]);

  const resetFilters = () => {
    setEmployeeId('all');
    setFrom(defaultFrom);
    setTo(today);
    setProjectInput('');
    setProject('');
    setPage(1);
  };

  const updateFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className={styles.page}>
      {/* Filters */}
      <div className={`card ${styles.filters}`}>
        <div className={`${styles.field} ${styles.fieldEmployee}`}>
          <label className="form-label" htmlFor="hist-emp">
            Employee
          </label>
          <select
            id="hist-emp"
            className={`select-field ${styles.control}`}
            value={employeeId}
            onChange={(e) => updateFilter(setEmployeeId)(e.target.value)}
          >
            <option value="all">All employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.employeeCode})
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className="form-label" htmlFor="hist-from">
            From
          </label>
          <input
            id="hist-from"
            type="date"
            className={`input-field ${styles.control}`}
            value={from}
            max={to || undefined}
            onChange={(e) => updateFilter(setFrom)(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className="form-label" htmlFor="hist-to">
            To
          </label>
          <input
            id="hist-to"
            type="date"
            className={`input-field ${styles.control}`}
            value={to}
            min={from || undefined}
            onChange={(e) => updateFilter(setTo)(e.target.value)}
          />
        </div>

        <div className={`${styles.field} ${styles.fieldProject}`}>
          <label className="form-label" htmlFor="hist-project">
            Project
          </label>
          <div className={styles.searchWrap}>
            <Search size={16} className={styles.searchIcon} aria-hidden />
            <input
              id="hist-project"
              type="search"
              className={`input-field ${styles.control} ${styles.searchInput}`}
              placeholder="Filter by project"
              value={projectInput}
              onChange={(e) => setProjectInput(e.target.value)}
            />
          </div>
        </div>

        <button
          type="button"
          className={`btn btn-secondary ${styles.resetBtn}`}
          onClick={resetFilters}
          disabled={!hasFilters}
        >
          <FilterX size={16} />
          <span>Reset</span>
        </button>
      </div>

      {/* Results */}
      <div className={`card ${styles.listCard}`}>
        <div className={styles.listHead} aria-hidden>
          <span>Employee</span>
          <span>Work date</span>
          <span>Time slot</span>
          <span>Project</span>
          <span>Work description</span>
          <span>Submitted</span>
        </div>

        {loading ? (
          <ul className={styles.list} aria-busy="true" aria-label="Loading history">
            {SKELETON_ROWS.map((i) => (
              <li key={i} className={styles.skeletonRow} />
            ))}
          </ul>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <History size={36} className={styles.emptyIcon} aria-hidden />
            <div className="empty-state-title">No reports found</div>
            <p>Try a wider date range or a different employee.</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {items.map((item) => (
              <li key={item.id} className={styles.row}>
                <div className={styles.person}>
                  <span className={styles.avatar}>
                    {getInitials(item.employee?.name) || <UserRound size={16} />}
                  </span>
                  <div className={styles.personText}>
                    <strong className={styles.name}>{item.employee?.name || '—'}</strong>
                    <span className={styles.code}>{item.employee?.employeeCode}</span>
                  </div>
                </div>

                <div className={styles.cell} data-label="Work date">
                  {formatDisplayDate(item.workDate)}
                </div>
                <div className={styles.cell} data-label="Time slot">
                  {item.workSlot
                    ? formatSlotRange(item.workSlot.startTime, item.workSlot.endTime)
                    : `Slot ${item.workSlotId}`}
                </div>
                <div className={styles.cell} data-label="Project">
                  {item.projectName || '—'}
                </div>
                <div className={`${styles.cell} ${styles.wide}`} data-label="Work description">
                  {item.workDescription}
                </div>
                <div className={`${styles.cell} ${styles.submitted}`} data-label="Submitted">
                  <span>{formatISTTime(item.submittedAt)}</span>
                  {item.isLate && <span className="badge badge-warning">Late</span>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && items.length > 0 && (
          <div className={styles.pagination}>
            <span>
              Page {page} of {totalPages} · {total} records
            </span>
            <div className={styles.pageBtns}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft size={16} />
                <span>Previous</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}