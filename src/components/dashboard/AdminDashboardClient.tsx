'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import PeopleIcon from '@mui/icons-material/People';
import PersonCheckIcon from '@mui/icons-material/HowToReg';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import VerifiedIcon from '@mui/icons-material/Verified';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { formatDisplayDate, formatISTTime, formatSlotRange } from '@/lib/utils/timezone';
import styles from './AdminDashboard.module.css';

interface SummaryData {
  date: string;
  isHolidayOrOff: boolean;
  holidayName: string | null;
  stats: {
    totalEmployees: number;
    activeEmployees: number;
    reportsSubmittedToday: number;
    pendingReports: number;
    employeesWithFullReports: number;
    incompleteReports: number;
  };
  teamProgress: Array<{
    id: string;
    name: string;
    designation: string;
    employeeCode: string;
    submittedSlots: number;
    pendingSlots: number;
    lastSubmission: string | null;
    status: string;
  }>;
  recentSubmissions: Array<{
    id: string;
    employeeId: string;
    employeeName: string;
    workDate: string;
    slotNumber: number;
    startTime: string;
    endTime: string;
    projectName: string | null;
    workDescription: string;
    submittedAt: string;
    isLate: boolean;
  }>;
}

export function AdminDashboardClient() {
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/reports/summary')
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="card" style={{ padding: 32 }}>Loading dashboard...</div>;
  }

  if (!data || !data.stats) {
    return <div className="card" style={{ padding: 32 }}>Failed to load dashboard data.</div>;
  }

  const statCards = [
    {
      label: 'Total Employees',
      value: data.stats.totalEmployees,
      icon: <PeopleIcon fontSize="small" />,
    },
    {
      label: 'Active Employees',
      value: data.stats.activeEmployees,
      icon: <PersonCheckIcon fontSize="small" />,
    },
    {
      label: 'Reports Today',
      value: data.stats.reportsSubmittedToday,
      icon: <AssignmentTurnedInIcon fontSize="small" />,
    },
    {
      label: 'Pending Reports',
      value: data.stats.pendingReports,
      icon: <PendingActionsIcon fontSize="small" />,
    },
    {
      label: '8/8 Complete',
      value: data.stats.employeesWithFullReports,
      icon: <VerifiedIcon fontSize="small" />,
    },
    {
      label: 'Incomplete',
      value: data.stats.incompleteReports,
      icon: <WarningAmberIcon fontSize="small" />,
    },
  ];

  return (
    <div>
      {data.isHolidayOrOff && (
        <div className={styles.holidayBanner}>
          Today ({formatDisplayDate(data.date)}) is marked as{' '}
          {data.holidayName ? `a Company Holiday (${data.holidayName})` : 'a Weekly Off Day'}.
          Hourly submissions are not required.
        </div>
      )}

      <div className={styles.statsGrid}>
        {statCards.map((s) => (
          <div key={s.label} className={`card ${styles.statCard}`}>
            <div className={styles.statHeader}>
              <span>{s.label}</span>
              <span className={styles.statIcon}>{s.icon}</span>
            </div>
            <div className={styles.statValue}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className={styles.mainGrid}>
        <section className={`card ${styles.sectionCard}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Team Progress Overview</h2>
            <Link href="/admin/reports" className="btn btn-secondary btn-sm">
              Inspect Reports
            </Link>
          </div>

          {data.teamProgress.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No active employees yet</div>
              <p>Add employees from the Employees page to track their hourly reports.</p>
              <Link href="/admin/employees" className="btn btn-primary btn-sm">
                Add Employee
              </Link>
            </div>
          ) : (
            <div className={styles.progressList}>
              {data.teamProgress.map((emp) => {
                const pct = Math.min(100, Math.round((emp.submittedSlots / 8) * 100));
                return (
                  <Link
                    key={emp.id}
                    href={`/admin/reports?employeeId=${emp.id}&date=${data.date}`}
                    className={styles.progressItem}
                  >
                    <div className={styles.progressTop}>
                      <div className={styles.empInfo}>
                        <span className={styles.empName}>{emp.name}</span>
                        <span className={styles.empDesig}>
                          {emp.designation} · {emp.employeeCode}
                        </span>
                      </div>
                      <div className={styles.progressMeta}>
                        <span>{emp.submittedSlots}/8 hours</span>
                        <span
                          className={`badge ${
                            emp.submittedSlots >= 8
                              ? 'badge-success'
                              : emp.submittedSlots > 0
                              ? 'badge-neutral'
                              : 'badge-muted'
                          }`}
                        >
                          {emp.status}
                        </span>
                      </div>
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={`${styles.barFill} ${
                          emp.submittedSlots >= 8 ? styles.barFillComplete : ''
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className={`card ${styles.sectionCard}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recent Work Submissions</h2>
            <Link href="/admin/history" className="btn btn-secondary btn-sm">
              View All
            </Link>
          </div>

          {data.recentSubmissions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No submissions yet</div>
              <p>Submitted hourly work reports will appear here in real time.</p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Date & Slot</th>
                    <th>Project</th>
                    <th>Work Description</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentSubmissions.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.employeeName}</strong>
                      </td>
                      <td>
                        <div>{formatDisplayDate(item.workDate)}</div>
                        <small style={{ color: 'var(--muted)' }}>
                          {formatSlotRange(item.startTime, item.endTime)}
                        </small>
                      </td>
                      <td>{item.projectName || '—'}</td>
                      <td className={styles.descCell} title={item.workDescription}>
                        {item.workDescription}
                      </td>
                      <td>
                        <div>{formatISTTime(item.submittedAt)}</div>
                        {item.isLate && (
                          <span className="badge badge-warning">Late</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
