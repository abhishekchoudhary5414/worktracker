'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  UserCheck,
  UserRound,
  UserX,
  Users,
} from 'lucide-react';
import { EmployeeSummaryDTO } from '@/types';
import { formatDisplayDate } from '@/lib/utils/timezone';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastProvider';
import styles from './Employees.module.css';

const PAGE_SIZE = 15;
const DAILY_SLOTS = 8;
const SLOT_MARKERS = Array.from({ length: DAILY_SLOTS }, (_, i) => i);

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
] as const;

const EMPTY_FORM = {
  name: '',
  email: '',
  employeeCode: '',
  designation: '',
  joiningDate: '',
  password: '',
  isActive: true,
};

type FormState = typeof EMPTY_FORM;

type ModalState =
  | { type: 'add' }
  | { type: 'edit'; emp: EmployeeSummaryDTO }
  | { type: 'reset'; emp: EmployeeSummaryDTO }
  | null;

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

const getSlotLevel = (count: number) =>
  count >= DAILY_SLOTS ? 'full' : count > 0 ? 'partial' : 'none';

export function EmployeesClient() {
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<EmployeeSummaryDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState('name');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [modal, setModal] = useState<ModalState>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Debounce search so we don't hit the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchEmployees = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
          status,
          sortBy,
          search,
        });
        const res = await fetch(`/api/admin/employees?${params}`, { signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setEmployees(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        showToast('Failed to load employees', 'error');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, status, sortBy, search, showToast]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchEmployees(controller.signal);
    return () => controller.abort();
  }, [fetchEmployees]);

  const send = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: unknown,
    successMsg: string,
    failMsg: string
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || failMsg, 'error');
        return false;
      }
      showToast(successMsg, 'success');
      return true;
    } catch {
      showToast('Network error', 'error');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const closeModal = () => {
    setModal(null);
    setForm(EMPTY_FORM);
    setNewPassword('');
    setShowPassword(false);
  };

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModal({ type: 'add' });
  };

  const openEdit = (emp: EmployeeSummaryDTO) => {
    setForm({
      ...EMPTY_FORM,
      name: emp.name,
      email: emp.email,
      designation: emp.designation,
      joiningDate: emp.joiningDate,
      isActive: emp.isActive,
    });
    setModal({ type: 'edit', emp });
  };

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (modal?.type === 'add') {
      const ok = await send(
        '/api/admin/employees',
        'POST',
        form,
        'Employee account created',
        'Failed to create employee'
      );
      if (ok) {
        closeModal();
        fetchEmployees();
      }
    } else if (modal?.type === 'edit') {
      const { name, email, designation, joiningDate, isActive } = form;
      const ok = await send(
        `/api/admin/employees/${modal.emp.id}`,
        'PATCH',
        { name, email, designation, joiningDate, isActive },
        'Employee updated',
        'Failed to update employee'
      );
      if (ok) {
        closeModal();
        fetchEmployees();
      }
    } else if (modal?.type === 'reset') {
      const ok = await send(
        `/api/admin/employees/${modal.emp.id}/reset-password`,
        'POST',
        { newPassword },
        `Password reset for ${modal.emp.name}`,
        'Failed to reset password'
      );
      if (ok) closeModal();
    }
  };

  const handleToggleStatus = async (emp: EmployeeSummaryDTO) => {
    const next = !emp.isActive;
    const ok = await send(
      `/api/admin/employees/${emp.id}/status`,
      'PATCH',
      { isActive: next },
      `${emp.name} ${next ? 'activated' : 'deactivated'}`,
      'Failed to update status'
    );
    if (ok) fetchEmployees();
  };

  const isFormModal = modal?.type === 'add' || modal?.type === 'edit';
  const modalTitle =
    modal?.type === 'add'
      ? 'Add employee'
      : modal?.type === 'edit'
        ? `Edit ${modal.emp.name}`
        : modal?.type === 'reset'
          ? `Reset password for ${modal.emp.name}`
          : '';
  const submitLabel =
    modal?.type === 'add'
      ? 'Create employee'
      : modal?.type === 'edit'
        ? 'Save changes'
        : 'Reset password';

  const passwordToggle = (
    <button
      type="button"
      className={styles.passwordToggle}
      onClick={() => setShowPassword((v) => !v)}
      aria-label={showPassword ? 'Hide password' : 'Show password'}
    >
      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );

  return (
    <div className={styles.page}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} aria-hidden />
          <input
            type="search"
            className={`input-field ${styles.searchInput}`}
            placeholder="Search by name, email or ID"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search employees"
          />
        </div>

        <div className={styles.segment} role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={styles.segmentBtn}
              aria-pressed={status === f.value}
              onClick={() => {
                setStatus(f.value);
                setPage(1);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          className={`select-field ${styles.sortSelect}`}
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            setPage(1);
          }}
          aria-label="Sort employees"
        >
          <option value="name">Sort by name</option>
          <option value="joiningDate">Sort by joining date</option>
        </select>

        <button type="button" className={`btn btn-primary ${styles.addBtn}`} onClick={openAdd}>
          <Plus size={18} />
          <span>Add employee</span>
        </button>
      </div>

      {/* List */}
      <div className={`card ${styles.listCard}`}>
        <div className={styles.listHead} aria-hidden>
          <span>Employee</span>
          <span>ID</span>
          <span>Designation</span>
          <span>Joined</span>
          <span>Status</span>
          <span>Today</span>
          <span>Actions</span>
        </div>

        {loading ? (
          <ul className={styles.list} aria-busy="true" aria-label="Loading employees">
            {SLOT_MARKERS.slice(0, 5).map((i) => (
              <li key={i} className={styles.skeletonRow} />
            ))}
          </ul>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            <Users size={36} className={styles.emptyIcon} aria-hidden />
            <div className="empty-state-title">No employees found</div>
            <p>Change the search or filter, or add a new employee.</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {employees.map((emp) => {
              const submitted = emp.submittedToday ?? 0;
              const level = getSlotLevel(submitted);
              return (
                <li key={emp.id} className={styles.row}>
                  <div className={styles.person}>
                    <span className={styles.avatar} data-active={emp.isActive}>
                      {getInitials(emp.name) || <UserRound size={18} />}
                    </span>
                    <div className={styles.personText}>
                      <strong className={styles.name}>{emp.name}</strong>
                      <span className={styles.email}>{emp.email}</span>
                    </div>
                  </div>

                  <div className={styles.cell} data-label="ID">
                    {emp.employeeCode}
                  </div>
                  <div className={styles.cell} data-label="Designation">
                    {emp.designation}
                  </div>
                  <div className={styles.cell} data-label="Joined">
                    {formatDisplayDate(emp.joiningDate)}
                  </div>
                  <div className={styles.cell} data-label="Status">
                    <span className={`badge ${emp.isActive ? 'badge-success' : 'badge-danger'}`}>
                      {emp.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className={styles.cell} data-label="Today">
                    <div
                      className={styles.slots}
                      data-level={level}
                      role="img"
                      aria-label={`${submitted} of ${DAILY_SLOTS} slots submitted today`}
                    >
                      <div className={styles.pips}>
                        {SLOT_MARKERS.map((i) => (
                          <span key={i} className={styles.pip} data-on={i < submitted} />
                        ))}
                      </div>
                      <span className={styles.slotCount}>
                        {submitted}/{DAILY_SLOTS}
                      </span>
                    </div>
                  </div>

                  <div className={styles.actions}>
                    <Link
                      href={`/admin/reports?employeeId=${emp.id}`}
                      className={styles.iconBtn}
                      title="View daily reports"
                      aria-label={`View daily reports for ${emp.name}`}
                    >
                      <ClipboardList size={16} />
                      <span>Reports</span>
                    </Link>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => openEdit(emp)}
                      title="Edit details"
                      aria-label={`Edit ${emp.name}`}
                    >
                      <Pencil size={16} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => setModal({ type: 'reset', emp })}
                      title="Reset password"
                      aria-label={`Reset password for ${emp.name}`}
                    >
                      <KeyRound size={16} />
                      <span>Reset</span>
                    </button>
                    <button
                      type="button"
                      className={`${styles.iconBtn} ${emp.isActive ? styles.danger : styles.success}`}
                      onClick={() => handleToggleStatus(emp)}
                      title={emp.isActive ? 'Deactivate' : 'Activate'}
                      aria-label={`${emp.isActive ? 'Deactivate' : 'Activate'} ${emp.name}`}
                    >
                      {emp.isActive ? <UserX size={16} /> : <UserCheck size={16} />}
                      <span>{emp.isActive ? 'Deactivate' : 'Activate'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && employees.length > 0 && (
          <div className={styles.pagination}>
            <span>
              Page {page} of {totalPages} · {total} employees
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

      {/* Add / Edit / Reset modal */}
      <Modal isOpen={modal !== null} onClose={closeModal} title={modalTitle}>
        <form className={styles.modalForm} onSubmit={handleSubmit}>
          {isFormModal && (
            <>
              <div className={styles.formGrid}>
                <div className="form-group">
                  <label className="form-label" htmlFor="emp-name">Full name</label>
                  <input
                    id="emp-name"
                    type="text"
                    className="input-field"
                    value={form.name}
                    onChange={(e) => setField('name', e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="emp-email">Email address</label>
                  <input
                    id="emp-email"
                    type="email"
                    className="input-field"
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    required
                  />
                </div>
                {modal?.type === 'add' && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="emp-code">Employee ID</label>
                    <input
                      id="emp-code"
                      type="text"
                      className="input-field"
                      placeholder="e.g. EMP-001"
                      value={form.employeeCode}
                      onChange={(e) => setField('employeeCode', e.target.value)}
                      required
                    />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label" htmlFor="emp-desig">Designation</label>
                  <input
                    id="emp-desig"
                    type="text"
                    className="input-field"
                    placeholder="e.g. Software Engineer"
                    value={form.designation}
                    onChange={(e) => setField('designation', e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="emp-join">Joining date</label>
                  <input
                    id="emp-join"
                    type="date"
                    className="input-field"
                    value={form.joiningDate}
                    onChange={(e) => setField('joiningDate', e.target.value)}
                    required
                  />
                </div>
                {modal?.type === 'add' && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="emp-pass">Temporary password</label>
                    <div className={styles.passwordWrap}>
                      <input
                        id="emp-pass"
                        type={showPassword ? 'text' : 'password'}
                        className="input-field"
                        minLength={6}
                        placeholder="Minimum 6 characters"
                        value={form.password}
                        onChange={(e) => setField('password', e.target.value)}
                        required
                      />
                      {passwordToggle}
                    </div>
                  </div>
                )}
              </div>

              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setField('isActive', e.target.checked)}
                />
                <span>Account is active</span>
              </label>
            </>
          )}

          {modal?.type === 'reset' && (
            <div className="form-group">
              <label className="form-label" htmlFor="emp-newpass">New password</label>
              <div className={styles.passwordWrap}>
                <input
                  id="emp-newpass"
                  type={showPassword ? 'text' : 'password'}
                  className="input-field"
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                {passwordToggle}
              </div>
            </div>
          )}

          <div className={styles.modalFooter}>
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting && <Loader2 size={16} className={styles.spin} />}
              <span>{submitLabel}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}