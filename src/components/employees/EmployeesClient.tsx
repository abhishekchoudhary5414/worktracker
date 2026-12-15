'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import LockResetIcon from '@mui/icons-material/LockReset';
import AssignmentIcon from '@mui/icons-material/Assignment';
import { EmployeeSummaryDTO } from '@/types';
import { formatDisplayDate } from '@/lib/utils/timezone';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastProvider';
import styles from './Employees.module.css';

export function EmployeesClient() {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState<EmployeeSummaryDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [editEmp, setEditEmp] = useState<EmployeeSummaryDTO | null>(null);
  const [resetEmp, setResetEmp] = useState<EmployeeSummaryDTO | null>(null);

  // Add form state
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formDesig, setFormDesig] = useState('');
  const [formJoining, setFormJoining] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Reset password state
  const [newPassword, setNewPassword] = useState('');

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
        status,
        sortBy,
        search,
      });
      const res = await fetch(`/api/admin/employees?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setEmployees(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch {
      showToast('Failed to load employees', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, status, sortBy, search, showToast]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          employeeCode: formCode,
          designation: formDesig,
          joiningDate: formJoining,
          password: formPassword,
          isActive: formActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to create employee', 'error');
      } else {
        showToast('Employee account created successfully', 'success');
        setAddOpen(false);
        setFormName('');
        setFormEmail('');
        setFormCode('');
        setFormDesig('');
        setFormJoining('');
        setFormPassword('');
        setFormActive(true);
        fetchEmployees();
      }
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (emp: EmployeeSummaryDTO) => {
    setEditEmp(emp);
    setFormName(emp.name);
    setFormEmail(emp.email);
    setFormDesig(emp.designation);
    setFormJoining(emp.joiningDate);
    setFormActive(emp.isActive);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmp) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/employees/${editEmp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          designation: formDesig,
          joiningDate: formJoining,
          isActive: formActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update employee', 'error');
      } else {
        showToast('Employee updated successfully', 'success');
        setEditEmp(null);
        fetchEmployees();
      }
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmp) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/employees/${resetEmp.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to reset password', 'error');
      } else {
        showToast(`Password reset for ${resetEmp.name}`, 'success');
        setResetEmp(null);
        setNewPassword('');
      }
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (emp: EmployeeSummaryDTO) => {
    try {
      const res = await fetch(`/api/admin/employees/${emp.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !emp.isActive }),
      });
      if (res.ok) {
        showToast(
          `${emp.name} ${!emp.isActive ? 'activated' : 'deactivated'}`,
          'success'
        );
        fetchEmployees();
      } else {
        showToast('Failed to update status', 'error');
      }
    } catch {
      showToast('Network error', 'error');
    }
  };

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.filters}>
          <input
            type="text"
            className={`input-field ${styles.searchInput}`}
            placeholder="Search name, email, or ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            className={`select-field ${styles.filterSelect}`}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
          <select
            className={`select-field ${styles.filterSelect}`}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="name">Sort by Name</option>
            <option value="joiningDate">Sort by Joining Date</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAddOpen(true)}
        >
          <AddIcon fontSize="small" />
          <span>Add Employee</span>
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            Loading employees...
          </div>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">No employees found</div>
            <p>Try adjusting your search/filters or add a new employee.</p>
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Employee ID</th>
                    <th>Designation</th>
                    <th>Joining Date</th>
                    <th>Status</th>
                    <th>Today</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.id}>
                      <td>
                        <div>
                          <strong>{emp.name}</strong>
                        </div>
                        <small style={{ color: 'var(--muted)' }}>{emp.email}</small>
                      </td>
                      <td>{emp.employeeCode}</td>
                      <td>{emp.designation}</td>
                      <td>{formatDisplayDate(emp.joiningDate)}</td>
                      <td>
                        <span
                          className={`badge ${
                            emp.isActive ? 'badge-success' : 'badge-danger'
                          }`}
                        >
                          {emp.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <strong>{emp.submittedToday ?? 0}/8</strong> slots
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          <Link
                            href={`/admin/reports?employeeId=${emp.id}`}
                            className={styles.iconBtn}
                            title="View Daily Reports"
                          >
                            <AssignmentIcon fontSize="inherit" />
                            <span>Reports</span>
                          </Link>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => openEditModal(emp)}
                            title="Edit Details"
                          >
                            <EditIcon fontSize="inherit" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => setResetEmp(emp)}
                            title="Reset Password"
                          >
                            <LockResetIcon fontSize="inherit" />
                            <span>Reset</span>
                          </button>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => handleToggleStatus(emp)}
                          >
                            {emp.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>
                Showing page {page} of {totalPages} ({total} total)
              </span>
              <div className={styles.pageBtns}>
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

      {/* Add Employee Modal */}
      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Employee"
      >
        <form className={styles.modalForm} onSubmit={handleAddSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="input-field"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Employee ID (Unique)</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. EMP-001"
              value={formCode}
              onChange={(e) => setFormCode(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Designation</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Software Engineer"
              value={formDesig}
              onChange={(e) => setFormDesig(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Joining Date</label>
            <input
              type="date"
              className="input-field"
              value={formJoining}
              onChange={(e) => setFormJoining(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Temporary Password</label>
            <input
              type="password"
              className="input-field"
              minLength={6}
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              required
            />
          </div>
          <div className={styles.modalFooter}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Creating...' : 'Create Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        isOpen={Boolean(editEmp)}
        onClose={() => setEditEmp(null)}
        title={`Edit Employee — ${editEmp?.name || ''}`}
      >
        <form className={styles.modalForm} onSubmit={handleEditSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="input-field"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Designation</label>
            <input
              type="text"
              className="input-field"
              value={formDesig}
              onChange={(e) => setFormDesig(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Joining Date</label>
            <input
              type="date"
              className="input-field"
              value={formJoining}
              onChange={(e) => setFormJoining(e.target.value)}
              required
            />
          </div>
          <div className={styles.modalFooter}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditEmp(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        isOpen={Boolean(resetEmp)}
        onClose={() => setResetEmp(null)}
        title={`Reset Password — ${resetEmp?.name || ''}`}
      >
        <form className={styles.modalForm} onSubmit={handleResetPassword}>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input
              type="password"
              className="input-field"
              minLength={6}
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className={styles.modalFooter}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setResetEmp(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Resetting...' : 'Reset Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
