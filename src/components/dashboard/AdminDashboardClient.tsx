'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  UserCheck,
  ClipboardCheck,
  Hourglass,
  BadgeCheck,
  ListTodo,
  Search,
  RefreshCw,
  CalendarOff,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Inbox,
  UserPlus,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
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
    status: string;
  }>;
  recentSubmissions: Array<{
    id: string;
    employeeName: string;
    workDate: string;
    startTime: string;
    endTime: string;
    projectName: string | null;
    workDescription: string;
    submittedAt: string;
    isLate: boolean;
  }>;
}

type Tone = 'default' | 'success' | 'warning' | 'danger';
type Progress = 'complete' | 'progress' | 'none';
type Filter = 'all' | Progress;

const SLOTS = 8;
const SLOT_MARKS = Array.from({ length: SLOTS }, (_, i) => i);
const REFRESH_MS = 60_000;
const EMPTY: SummaryData['teamProgress'] = [];

const STAT_CARDS: Array<{
  key: keyof SummaryData['stats'];
  label: string;
  icon: LucideIcon;
  tone: Tone;
  href: string;
}> = [
    { key: 'totalEmployees', label: 'Total Employees', icon: Users, tone: 'default', href: '/admin/employees' },
    { key: 'activeEmployees', label: 'Active Employees', icon: UserCheck, tone: 'success', href: '/admin/employees' },
    { key: 'reportsSubmittedToday', label: 'Reports Today', icon: ClipboardCheck, tone: 'default', href: '/admin/reports' },
    { key: 'pendingReports', label: 'Pending Reports', icon: Hourglass, tone: 'warning', href: '/admin/reports' },
    { key: 'employeesWithFullReports', label: '8/8 Complete', icon: BadgeCheck, tone: 'success', href: '/admin/reports' },
    { key: 'incompleteReports', label: 'Incomplete', icon: ListTodo, tone: 'danger', href: '/admin/reports' },
  ];

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'complete', label: 'Complete' },
  { key: 'progress', label: 'In progress' },
  { key: 'none', label: 'Not started' },
];

const BADGE: Record<Progress, string> = {
  complete: 'badge-success',
  progress: 'badge-neutral',
  none: 'badge-muted',
};

const getProgress = (slots: number): Progress =>
  slots >= SLOTS ? 'complete' : slots > 0 ? 'progress' : 'none';

const getInitials = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function AdminDashboardClient() {
  const [data, setData] = useState<SummaryData | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/reports/summary', { cache: 'no-store' });
      if (!res.ok) throw new Error('Request failed');
      const json: SummaryData = await res.json();
      if (!json?.stats) throw new Error('Invalid data');
      setData(json);
      setUpdatedAt(new Date().toISOString());
      setStatus('ready');
    } catch {
      // A failed background refresh keeps the data already on screen
      setStatus((prev) => (prev === 'ready' ? prev : 'error'));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => !document.hidden && load(true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const team = data?.teamProgress ?? EMPTY;

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: team.length, complete: 0, progress: 0, none: 0 };
    team.forEach((e) => c[getProgress(e.submittedSlots)]++);
    return c;
  }, [team]);

  const visibleTeam = useMemo(() => {
    const q = query.trim().toLowerCase();
    return team.filter(
      (e) =>
        (filter === 'all' || getProgress(e.submittedSlots) === filter) &&
        (!q || e.name.toLowerCase().includes(q) || e.employeeCode.toLowerCase().includes(q)),
    );
  }, [team, query, filter]);

  if (status === 'loading') return <DashboardSkeleton />;

  if (status === 'error' || !data) {
    return (
      <div className={`card ${styles.errorState}`} role="alert">
        <WifiOff size={32} />
        <h2 className={styles.errorTitle}>Couldn&apos;t load the dashboard</h2>
        <p>Check your connection and try again.</p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setStatus('loading');
            load();
          }}
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {data.isHolidayOrOff && (
        <div className={styles.holidayBanner}>
          <CalendarOff size={18} />
          <p>
            Today ({formatDisplayDate(data.date)}) is marked as{' '}
            {data.holidayName ? `a Company Holiday (${data.holidayName})` : 'a Weekly Off Day'}.
            Hourly submissions are not required.
          </p>
        </div>
      )}

      <div className={styles.toolbar}>
        <div>
          <span className={styles.toolbarDate}>{formatDisplayDate(data.date)}</span>
          {updatedAt && <span className={styles.updated}>Updated {formatISTTime(updatedAt)}</span>}
        </div>
        <button
          type="button"
          className={styles.refreshBtn}
          onClick={() => load(true)}
          disabled={refreshing}
          aria-label="Refresh dashboard"
        >
          <RefreshCw size={15} className={refreshing ? styles.spin : ''} />
          <span>Refresh</span>
        </button>
      </div>

      <div className={styles.statsGrid}>
        {STAT_CARDS.map(({ key, label, icon: Icon, tone, href }) => (
          <Link key={key} href={href} className={`card ${styles.statCard}`} data-tone={tone}>
            <span className={styles.statIcon}>
              <Icon size={18} />
            </span>
            <span className={styles.statLabel}>{label}</span>
            <span className={styles.statValue}>{data.stats[key]}</span>
            <ArrowUpRight size={16} className={styles.statArrow} aria-hidden="true" />
          </Link>
        ))}
      </div>

      <div className={styles.mainGrid}>
        {/* ---------- Team progress ---------- */}
        <section className={`card ${styles.sectionCard}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              Team Progress <span className={styles.count}>{team.length}</span>
            </h2>
            <Link href="/admin/reports" className="btn btn-secondary btn-sm">
              Inspect Reports
            </Link>
          </div>

          {team.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No active employees yet</div>
              <p>Add employees from the Employees page to track their hourly reports.</p>
              <Link href="/admin/employees" className="btn btn-primary btn-sm">
                <UserPlus size={14} /> Add Employee
              </Link>
            </div>
          ) : (
            <>
              <div className={styles.controls}>
                <label className={styles.search}>
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Search name or code"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search employees"
                  />
                </label>
                <div className={styles.chips} role="group" aria-label="Filter by progress">
                  {FILTERS.map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      className={`${styles.chip} ${filter === key ? styles.chipActive : ''}`}
                      onClick={() => setFilter(key)}
                      aria-pressed={filter === key}
                    >
                      {label} <span>{counts[key]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {visibleTeam.length === 0 ? (
                <p className={styles.noMatch}>No employees match your search.</p>
              ) : (
                <div className={styles.progressList}>
                  {visibleTeam.map((emp) => {
                    const state = getProgress(emp.submittedSlots);
                    return (
                      <Link
                        key={emp.id}
                        href={`/admin/reports?employeeId=${emp.id}&date=${data.date}`}
                        className={styles.progressItem}
                      >
                        <div className={styles.progressTop}>
                          <span className={styles.avatar}>{getInitials(emp.name)}</span>
                          <div className={styles.empInfo}>
                            <span className={styles.empName}>{emp.name}</span>
                            <span className={styles.empDesig}>
                              {emp.designation} · {emp.employeeCode}
                            </span>
                          </div>
                          <div className={styles.progressMeta}>
                            <span className={styles.slotCount}>
                              {emp.submittedSlots}/{SLOTS}
                            </span>
                            <span className={`badge ${BADGE[state]}`}>{emp.status}</span>
                          </div>
                          <ChevronRight size={16} className={styles.chevron} aria-hidden="true" />
                        </div>
                        <div
                          className={styles.segments}
                          data-state={state}
                          role="progressbar"
                          aria-label={`${emp.name} hourly reports`}
                          aria-valuemin={0}
                          aria-valuemax={SLOTS}
                          aria-valuenow={emp.submittedSlots}
                        >
                          {SLOT_MARKS.map((i) => (
                            <span key={i} className={i < emp.submittedSlots ? styles.filled : ''} />
                          ))}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        {/* ---------- Recent submissions ---------- */}
        <section className={`card ${styles.sectionCard}`}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recent Work Submissions</h2>
            <Link href="/admin/history" className="btn btn-secondary btn-sm">
              View All
            </Link>
          </div>

          {data.recentSubmissions.length === 0 ? (
            <div className={styles.emptyFeed}>
              <Inbox size={28} />
              <strong>No submissions yet</strong>
              <p>Submitted hourly work reports will appear here.</p>
            </div>
          ) : (
            <ul className={styles.feed}>
              {data.recentSubmissions.map((item) => (
                <li key={item.id} className={styles.feedItem}>
                  <span className={styles.avatar}>{getInitials(item.employeeName)}</span>
                  <div className={styles.feedBody}>
                    <div className={styles.feedTop}>
                      <strong className={styles.empName}>{item.employeeName}</strong>
                      {item.projectName && <span className={styles.project}>{item.projectName}</span>}
                    </div>
                    <p className={styles.desc} title={item.workDescription}>
                      {item.workDescription}
                    </p>
                    <div className={styles.feedMeta}>
                      <span>
                        <Clock size={12} aria-hidden="true" />
                        {formatSlotRange(item.startTime, item.endTime)}
                      </span>
                      <span>{formatDisplayDate(item.workDate)}</span>
                      <span>Submitted {formatISTTime(item.submittedAt)}</span>
                      {item.isLate && <span className="badge badge-warning">Late</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Loading dashboard">
      <div className={styles.statsGrid}>
        {STAT_CARDS.map((s) => (
          <div key={s.key} className={`card ${styles.skeleton} ${styles.skelStat}`} />
        ))}
      </div>
      <div className={styles.mainGrid}>
        <div className={`card ${styles.skeleton} ${styles.skelSection}`} />
        <div className={`card ${styles.skeleton} ${styles.skelSection}`} />
      </div>
    </div>
  );
}