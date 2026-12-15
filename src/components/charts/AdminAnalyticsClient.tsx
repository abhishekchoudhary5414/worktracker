'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  CalendarRange,
  ClipboardCheck,
  Clock,
  Users,
  BadgeCheck,
  BarChart3,
  RefreshCw,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { addDaysToDateString, getISTDateString } from '@/lib/utils/timezone';
import styles from './AdminAnalytics.module.css';

interface AnalyticsData {
  totalReports: number;
  lateReports: number;
  activeEmployees: number;
  dailyTrends: Array<{ date: string; submitted: number; late: number }>;
  employeeComparison: Array<{ name: string; reports: number }>;
}

type Tone = 'default' | 'success' | 'warning';

const PRESETS = [7, 14, 30];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURSOR = { fill: 'var(--accent)', opacity: 0.5 };
const LEGEND = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'late', label: 'Late' },
];

const KPI_CARDS: Array<{
  label: string;
  icon: LucideIcon;
  tone: Tone;
  getValue: (d: AnalyticsData) => string | number;
}> = [
    { label: 'Total Reports Submitted', icon: ClipboardCheck, tone: 'default', getValue: (d) => d.totalReports },
    { label: 'Late Submissions', icon: Clock, tone: 'warning', getValue: (d) => d.lateReports },
    {
      label: 'On-time Rate',
      icon: BadgeCheck,
      tone: 'success',
      getValue: (d) =>
        d.totalReports > 0 ? `${Math.round(((d.totalReports - d.lateReports) / d.totalReports) * 100)}%` : '—',
    },
    { label: 'Active Employees', icon: Users, tone: 'default', getValue: (d) => d.activeEmployees },
  ];

// Created once, not on every render. Dates are plain YYYY-MM-DD, so format in UTC to avoid day shifts.
const shortDate = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const toDate = (d: string) => new Date(`${d}T00:00:00Z`);
const truncate = (s: string) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);

interface TooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: Array<{ dataKey?: string | number; name?: string; value?: number }>;
}

function ChartTooltip({ active, label, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const title = typeof label === 'string' && DATE_RE.test(label) ? longDate.format(toDate(label)) : label;

  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltipTitle}>{title}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className={styles.tooltipRow}>
          <i className={styles.dot} data-key={p.dataKey} />
          <span>{p.name}</span>
          <strong>{p.value}</strong>
        </div>
      ))}
    </div>
  );
}

function ChartCard({
  title,
  legend,
  empty,
  children,
}: {
  title: string;
  legend?: ReactNode;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`card ${styles.chartCard}`}>
      <div className={styles.chartHeader}>
        <h2 className={styles.chartTitle}>{title}</h2>
        {legend}
      </div>
      {empty ? (
        <div className={styles.empty}>
          <BarChart3 size={28} />
          <p>No submissions in this period.</p>
        </div>
      ) : (
        <div className={styles.chart}>{children}</div>
      )}
    </section>
  );
}

export function AdminAnalyticsClient() {
  const today = getISTDateString();
  const [from, setFrom] = useState(() => addDaysToDateString(today, -13));
  const [to, setTo] = useState(today);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [fetching, setFetching] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setFetching(true);

    fetch(`/api/admin/analytics?from=${from}&to=${to}`, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error('Request failed');
        return r.json();
      })
      .then((d: AnalyticsData) => {
        if (typeof d?.totalReports !== 'number') throw new Error('Invalid data');
        setData(d);
        setStatus('ready');
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setStatus('error');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setFetching(false);
      });

    // Cancels the previous request when the dates change quickly (no out-of-order results)
    return () => ctrl.abort();
  }, [from, to, attempt]);

  const employees = useMemo(
    () => [...(data?.employeeComparison ?? [])].sort((a, b) => b.reports - a.reports),
    [data],
  );

  const applyPreset = (days: number) => {
    setFrom(addDaysToDateString(today, -(days - 1)));
    setTo(today);
  };

  const changeFrom = (value: string) => {
    if (!value) return;
    setFrom(value);
    if (value > to) setTo(value);
  };

  const changeTo = (value: string) => {
    if (!value) return;
    setTo(value);
    if (value < from) setFrom(value);
  };

  const hasDaily = data?.dailyTrends.some((d) => d.submitted > 0 || d.late > 0) ?? false;

  return (
    <div className={styles.page}>
      <div className={`card ${styles.toolbar}`}>
        <div className={styles.presets} role="group" aria-label="Quick date ranges">
          {PRESETS.map((days) => {
            const active = to === today && from === addDaysToDateString(today, -(days - 1));
            return (
              <button
                key={days}
                type="button"
                className={`${styles.chip} ${active ? styles.chipActive : ''}`}
                onClick={() => applyPreset(days)}
                aria-pressed={active}
              >
                {days} days
              </button>
            );
          })}
        </div>

        <div className={styles.dates}>
          <CalendarRange size={18} className={styles.dateIcon} aria-hidden="true" />
          <label className={styles.field}>
            <span>From</span>
            <input
              type="date"
              className={styles.dateInput}
              value={from}
              max={to}
              onChange={(e) => changeFrom(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span>To</span>
            <input
              type="date"
              className={styles.dateInput}
              value={to}
              min={from}
              max={today}
              onChange={(e) => changeTo(e.target.value)}
            />
          </label>
        </div>

        {fetching && status === 'ready' && (
          <span className={styles.updating} role="status">
            <RefreshCw size={14} className={styles.spin} /> Updating
          </span>
        )}
      </div>

      {status === 'loading' && (
        <div aria-busy="true" aria-label="Loading analytics">
          <div className={styles.kpiGrid}>
            {KPI_CARDS.map((k) => (
              <div key={k.label} className={`card ${styles.skeleton} ${styles.skelKpi}`} />
            ))}
          </div>
          <div className={styles.chartGrid}>
            <div className={`card ${styles.skeleton} ${styles.skelChart}`} />
            <div className={`card ${styles.skeleton} ${styles.skelChart}`} />
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className={`card ${styles.errorState}`} role="alert">
          <WifiOff size={32} />
          <h2 className={styles.errorTitle}>Couldn&apos;t load analytics</h2>
          <p>Check your connection and try again.</p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setStatus('loading');
              setAttempt((a) => a + 1);
            }}
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {status === 'ready' && data && (
        <div className={styles.content} data-fetching={fetching}>
          <div className={styles.kpiGrid}>
            {KPI_CARDS.map(({ label, icon: Icon, tone, getValue }) => (
              <div key={label} className={`card ${styles.kpiCard}`} data-tone={tone}>
                <span className={styles.kpiIcon}>
                  <Icon size={18} />
                </span>
                <span className={styles.kpiLabel}>{label}</span>
                <span className={styles.kpiValue}>{getValue(data)}</span>
              </div>
            ))}
          </div>

          <div className={styles.chartGrid}>
            <ChartCard
              title="Daily Submission Trends"
              empty={!hasDaily}
              legend={
                <div className={styles.legend}>
                  {LEGEND.map(({ key, label }) => (
                    <span key={key} className={styles.legendItem}>
                      <i className={styles.dot} data-key={key} />
                      {label}
                    </span>
                  ))}
                </div>
              }
            >
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data.dailyTrends}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d: string) => shortDate.format(toDate(d))}
                    minTickGap={16}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={32} />
                  <Tooltip content={<ChartTooltip />} cursor={CURSOR} />
                  <Bar dataKey="submitted" name="Submitted" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="late" name="Late" fill="var(--warning)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Employee-wise Submission Comparison" empty={employees.length === 0}>
              {/* Horizontal bars: names stay readable on phones and the chart grows with the team */}
              <ResponsiveContainer width="100%" height={Math.max(300, employees.length * 38)}>
                <BarChart data={employees} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={100}
                    tickFormatter={truncate}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={CURSOR} />
                  <Bar dataKey="reports" name="Reports" fill="var(--secondary)" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}