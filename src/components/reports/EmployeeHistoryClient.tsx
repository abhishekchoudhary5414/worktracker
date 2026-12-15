'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarX,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  FileText,
  FolderKanban,
  RotateCcw,
  RotateCw,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react';
import { WorkReportDTO } from '@/types';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatISTTime,
  formatSlotRange,
  getISTDateString,
} from '@/lib/utils/timezone';
import styles from './EmployeeHistory.module.css';

type Status = 'loading' | 'ready' | 'error';
type Range = [string, string];

interface HistoryData {
  items: WorkReportDTO[];
  total: number;
  totalPages: number;
}

const PAGE_SIZE = 20;
const DEFAULT_RANGE_DAYS = 30;
const SEARCH_DEBOUNCE_MS = 350;
const LONG_TEXT_CHARS = 180;
const SKELETON_ROWS = [0, 1, 2, 3];
const EMPTY_DATA: HistoryData = { items: [], total: 0, totalPages: 1 };

const QUICK_RANGES: { id: string; label: string; getRange: (today: string) => Range }[] = [
  { id: 'today', label: 'Today', getRange: (t) => [t, t] },
  {
    id: 'yesterday',
    label: 'Yesterday',
    getRange: (t) => {
      const y = addDaysToDateString(t, -1);
      return [y, y];
    },
  },
  { id: 'week', label: 'Last 7 days', getRange: (t) => [addDaysToDateString(t, -7), t] },
  { id: 'month', label: 'Last 30 days', getRange: (t) => [addDaysToDateString(t, -30), t] },
];

type Tone = 'neutral' | 'warning' | 'danger';

interface StateViewProps {
  tone?: Tone;
  icon: LucideIcon;
  title: string;
  text: string;
  actionLabel?: string;
  actionIcon?: LucideIcon;
  onAction?: () => void;
  alert?: boolean;
}

function StateView({
  tone = 'neutral',
  icon: Icon,
  title,
  text,
  actionLabel,
  actionIcon: ActionIcon = RotateCcw,
  onAction,
  alert,
}: StateViewProps) {
  return (
    <div className={styles.state} role={alert ? 'alert' : undefined}>
      <span className={`${styles.stateIcon} ${styles[`tone_${tone}`]}`}>
        <Icon size={28} />
      </span>
      <h3 className={styles.stateTitle}>{title}</h3>
      <p className={styles.stateText}>{text}</p>
      {actionLabel && onAction && (
        <button type="button" className={styles.primaryBtn} onClick={onAction}>
          <ActionIcon size={16} />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}

interface ReportCardProps {
  item: WorkReportDTO;
  isOpen: boolean;
  onToggle: (id: WorkReportDTO['id']) => void;
}

function ReportCard({ item, isOpen, onToggle }: ReportCardProps) {
  const isLong = item.workDescription.length > LONG_TEXT_CHARS;

  return (
    <li className={`${styles.item} ${item.isLate ? styles.itemLate : ''}`}>
      <div className={styles.meta}>
        <span className={styles.slot}>
          <Clock size={14} />
          {item.workSlot
            ? formatSlotRange(item.workSlot.startTime, item.workSlot.endTime)
            : `Slot ${item.workSlotId}`}
        </span>
        {item.projectName ? (
          <span className={styles.project}>
            <FolderKanban size={14} />
            <span className={styles.projectName}>{item.projectName}</span>
          </span>
        ) : (
          <span className={styles.noProject}>No project</span>
        )}
      </div>

      <div className={styles.body}>
        <p className={`${styles.desc} ${isOpen ? styles.descOpen : ''}`}>{item.workDescription}</p>
        {isLong && (
          <button
            type="button"
            className={`${styles.more} ${isOpen ? styles.moreOpen : ''}`}
            aria-expanded={isOpen}
            onClick={() => onToggle(item.id)}
          >
            <span>{isOpen ? 'Show less' : 'Show more'}</span>
            <ChevronDown size={16} />
          </button>
        )}
      </div>

      <div className={styles.submitted}>
        <span className={styles.submittedAt}>Submitted {formatISTTime(item.submittedAt)}</span>
        <span className={`${styles.badge} ${item.isLate ? styles.badgeLate : styles.badgeOnTime}`}>
          {item.isLate ? <Clock size={12} /> : <Check size={12} />}
          {item.isLate ? 'Late' : 'On time'}
        </span>
      </div>
    </li>
  );
}

export function EmployeeHistoryClient() {
  const today = getISTDateString();
  const yesterday = addDaysToDateString(today, -1);
  const defaultFrom = addDaysToDateString(today, -DEFAULT_RANGE_DAYS);

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(today);
  const [projectInput, setProjectInput] = useState('');
  const [project, setProject] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryData>(EMPTY_DATA);
  const [status, setStatus] = useState<Status>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState<Set<WorkReportDTO['id']>>(new Set());
  const panelRef = useRef<HTMLDivElement>(null);

  const invalidRange = Boolean(from && to && from > to);

  // Debounce the project filter so we don't fetch on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setProject(projectInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [projectInput]);

  useEffect(() => {
    if (invalidRange) return;

    const controller = new AbortController();
    const params = new URLSearchParams({
      mode: 'history',
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (project) params.set('project', project);

    setStatus('loading');
    fetch(`/api/work-reports?${params}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Request failed');
        return res.json();
      })
      .then((json) => {
        setData({
          items: json.items ?? [],
          total: json.total ?? 0,
          totalPages: json.totalPages ?? 1,
        });
        setExpanded(new Set());
        setStatus('ready');
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setStatus('error');
      });

    return () => controller.abort();
  }, [from, to, project, page, reloadKey, invalidRange]);

  const days = useMemo(() => {
    const byDate = new Map<string, WorkReportDTO[]>();
    for (const item of data.items) {
      const group = byDate.get(item.workDate);
      if (group) group.push(item);
      else byDate.set(item.workDate, [item]);
    }
    return [...byDate.entries()];
  }, [data.items]);

  const lateCount = useMemo(() => data.items.filter((i) => i.isLate).length, [data.items]);
  const activeRange = QUICK_RANGES.find((r) => {
    const [f, t] = r.getRange(today);
    return f === from && t === to;
  })?.id;
  const isDefaultFilters = from === defaultFrom && to === today && !projectInput;
  const showTotal = (status === 'ready' || data.total > 0) && !invalidRange;

  const changeRange = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom);
    setTo(nextTo);
    setPage(1);
  };

  const resetFilters = () => {
    changeRange(defaultFrom, today);
    setProjectInput('');
    setProject('');
  };

  const goToPage = (next: number) => {
    setPage(next);
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleExpanded = (id: WorkReportDTO['id']) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const dayTag = (date: string) => {
    const d = date.slice(0, 10);
    return d === today ? 'Today' : d === yesterday ? 'Yesterday' : null;
  };

  const renderBody = () => {
    if (invalidRange) {
      return (
        <StateView
          alert
          tone="warning"
          icon={CalendarX}
          title="Start date is after end date"
          text="Pick an end date on or after the start date."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      );
    }

    if (status === 'loading') {
      return (
        <ul className={styles.list} aria-busy="true" aria-label="Loading work reports">
          {SKELETON_ROWS.map((row) => (
            <li key={row} className={styles.skeletonRow}>
              <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
              <div className={`${styles.skeleton} ${styles.skeletonWide}`} />
              <div className={`${styles.skeleton} ${styles.skeletonMedium}`} />
            </li>
          ))}
        </ul>
      );
    }

    if (status === 'error') {
      return (
        <StateView
          alert
          tone="danger"
          icon={RotateCw}
          title="Couldn’t load work history"
          text="Check your connection and try again."
          actionLabel="Try again"
          actionIcon={RotateCw}
          onAction={() => setReloadKey((k) => k + 1)}
        />
      );
    }

    if (data.items.length === 0) {
      return (
        <StateView
          icon={FileSearch}
          title="No work reports found"
          text="Try a wider date range or a different project name."
          actionLabel={isDefaultFilters ? undefined : 'Reset filters'}
          onAction={resetFilters}
        />
      );
    }

    const firstShown = (page - 1) * PAGE_SIZE + 1;
    const lastShown = firstShown + data.items.length - 1;

    return (
      <>
        {days.map(([date, reports]) => {
          const tag = dayTag(date);
          return (
            <section key={date} className={styles.day} aria-label={formatDisplayDate(date)}>
              <header className={styles.dayHead}>
                <h3 className={styles.dayTitle}>
                  <CalendarDays size={16} />
                  <span>{formatDisplayDate(date)}</span>
                  {tag && <span className={styles.dayTag}>{tag}</span>}
                </h3>
                <span className={styles.dayCount}>
                  {reports.length} {reports.length === 1 ? 'report' : 'reports'}
                </span>
              </header>

              <ul className={styles.list}>
                {reports.map((item) => (
                  <ReportCard
                    key={item.id}
                    item={item}
                    isOpen={expanded.has(item.id)}
                    onToggle={toggleExpanded}
                  />
                ))}
              </ul>
            </section>
          );
        })}

        <nav className={styles.pager} aria-label="Pagination">
          <p className={styles.pagerInfo}>
            <span>
              Showing{' '}
              <strong>
                {firstShown}–{lastShown}
              </strong>{' '}
              of <strong>{data.total}</strong>
            </span>
            <span className={styles.pagerPage}>
              Page {page} of {data.totalPages}
            </span>
          </p>
          <div className={styles.pagerButtons}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
            >
              <ChevronLeft size={16} />
              <span>Previous</span>
            </button>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page >= data.totalPages}
              onClick={() => goToPage(page + 1)}
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </nav>
      </>
    );
  };

  return (
    <div className={styles.root}>
      <section className={styles.hero} aria-label="Summary">
        <div className={styles.heroMain}>
          <span className={styles.heroIcon}>
            <FileText size={24} />
          </span>
          <div>
            <p className={styles.heroLabel}>Work reports in range</p>
            <p className={styles.heroValue}>{showTotal ? data.total : '–'}</p>
            <p className={styles.heroRange}>
              {from === to
                ? formatDisplayDate(from)
                : `${formatDisplayDate(from)} to ${formatDisplayDate(to)}`}
            </p>
          </div>
        </div>

        {status === 'ready' && !invalidRange && (
          <dl className={styles.heroStats}>
            <div className={styles.heroStat}>
              <dt>Days on this page</dt>
              <dd>{days.length}</dd>
            </div>
            <div className={styles.heroStat}>
              <dt>Late on this page</dt>
              <dd>{lateCount}</dd>
            </div>
          </dl>
        )}
      </section>

      <section className={styles.filters} aria-label="Filters">
        <div className={styles.quick} role="group" aria-label="Quick date ranges">
          {QUICK_RANGES.map((range) => (
            <button
              key={range.id}
              type="button"
              className={`${styles.chip} ${activeRange === range.id ? styles.chipActive : ''}`}
              aria-pressed={activeRange === range.id}
              onClick={() => changeRange(...range.getRange(today))}
            >
              {range.label}
            </button>
          ))}
        </div>

        <div className={styles.fields}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="history-from">
              From
            </label>
            <input
              id="history-from"
              type="date"
              className={styles.input}
              value={from}
              max={to || undefined}
              onChange={(e) => changeRange(e.target.value, to)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="history-to">
              To
            </label>
            <input
              id="history-to"
              type="date"
              className={styles.input}
              value={to}
              min={from || undefined}
              onChange={(e) => changeRange(from, e.target.value)}
            />
          </div>
          <div className={`${styles.field} ${styles.fieldWide}`}>
            <label className={styles.label} htmlFor="history-project">
              Project
            </label>
            <div className={styles.inputWrap}>
              <Search size={18} className={styles.inputIcon} />
              <input
                id="history-project"
                type="search"
                className={`${styles.input} ${styles.inputWithIcon}`}
                placeholder="Filter by project"
                value={projectInput}
                onChange={(e) => setProjectInput(e.target.value)}
              />
              {projectInput && (
                <button
                  type="button"
                  className={styles.clearBtn}
                  aria-label="Clear project filter"
                  onClick={() => setProjectInput('')}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        </div>

        {!isDefaultFilters && (
          <button type="button" className={styles.resetBtn} onClick={resetFilters}>
            <RotateCcw size={16} />
            <span>Reset filters</span>
          </button>
        )}
      </section>

      <div className={styles.panel} ref={panelRef}>
        {renderBody()}
      </div>
    </div>
  );
}