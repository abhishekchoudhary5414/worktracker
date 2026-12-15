'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  History,
  Info,
  Loader2,
  PartyPopper,
  RotateCw,
  Search,
  SearchX,
  Trash2,
  X,
} from 'lucide-react';
import { HolidayDTO } from '@/types';
import { formatDisplayDate } from '@/lib/utils/timezone';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastProvider';
import styles from './AdminCalendar.module.css';

type Filter = 'all' | 'upcoming' | 'past';
type Tone = 'today' | 'soon' | 'upcoming' | 'past';
type Status = 'loading' | 'ready' | 'error';

interface HolidayItem extends HolidayDTO {
  date: Date;
  daysAway: number;
}

interface FormState {
  name: string;
  date: string;
  description: string;
}

const EMPTY_FORM: FormState = { name: '', date: '', description: '' };
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'all', label: 'All' },
];
const MS_PER_DAY = 86_400_000;
const SOON_THRESHOLD_DAYS = 7;
const SKELETON_ROWS = [0, 1, 2, 3];

const MONTH_YEAR = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const MONTH_SHORT = new Intl.DateTimeFormat('en-US', { month: 'short' });
const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'long' });

const BADGE_CLASS: Record<Tone, string> = {
  today: styles.badgeToday,
  soon: styles.badgeSoon,
  upcoming: styles.badgeUpcoming,
  past: styles.badgePast,
};

/** Parses the YYYY-MM-DD part as a local date so the day never shifts with timezone. */
function toLocalDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function startOfToday(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function getTone(daysAway: number): Tone {
  if (daysAway < 0) return 'past';
  if (daysAway === 0) return 'today';
  return daysAway <= SOON_THRESHOLD_DAYS ? 'soon' : 'upcoming';
}

function describeDays(daysAway: number): string {
  if (daysAway === 0) return 'Today';
  if (daysAway === 1) return 'Tomorrow';
  if (daysAway === -1) return 'Yesterday';
  return daysAway > 0 ? `In ${daysAway} days` : `${-daysAway} days ago`;
}

export function AdminCalendarClient() {
  const { showToast } = useToast();

  const [holidays, setHolidays] = useState<HolidayDTO[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [filter, setFilter] = useState<Filter>('upcoming');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchHolidays = useCallback(async (showLoading = true) => {
    if (showLoading) setStatus('loading');
    try {
      const res = await fetch('/api/admin/holidays');
      if (!res.ok) throw new Error('Request failed');
      const data = await res.json();
      setHolidays(data.items ?? []);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  const items = useMemo<HolidayItem[]>(() => {
    const today = startOfToday();
    return holidays
      .map((h) => {
        const date = toLocalDate(h.holidayDate);
        return { ...h, date, daysAway: Math.round((date.getTime() - today) / MS_PER_DAY) };
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [holidays]);

  const nextHoliday = items.find((i) => i.daysAway >= 0);
  const upcomingCount = items.filter((i) => i.daysAway >= 0).length;
  const pastCount = items.length - upcomingCount;
  const counts: Record<Filter, number> = {
    all: items.length,
    upcoming: upcomingCount,
    past: pastCount,
  };

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((i) => {
      const matchesFilter =
        filter === 'all' || (filter === 'upcoming' ? i.daysAway >= 0 : i.daysAway < 0);
      const matchesQuery =
        !q ||
        i.holidayName.toLowerCase().includes(q) ||
        (i.description ?? '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
    if (filter === 'past') list.reverse();

    const byMonth = new Map<string, HolidayItem[]>();
    for (const item of list) {
      const key = MONTH_YEAR.format(item.date);
      byMonth.set(key, [...(byMonth.get(key) ?? []), item]);
    }
    return [...byMonth.entries()];
  }, [items, filter, query]);

  const handleField =
    (field: keyof FormState) =>
      (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const closeModal = () => {
    setModalOpen(false);
    setForm(EMPTY_FORM);
  };

  const clearFilters = () => {
    setQuery('');
    setFilter('all');
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holidayName: form.name,
          holidayDate: form.date,
          description: form.description || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to add holiday', 'error');
        return;
      }
      showToast('Holiday added', 'success');
      closeModal();
      fetchHolidays(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    try {
      const res = await fetch(`/api/admin/holidays/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Holiday removed', 'success');
        fetchHolidays(false);
      } else {
        showToast('Failed to remove holiday', 'error');
      }
    } finally {
      setRemovingId(null);
      setConfirmId(null);
    }
  };

  const renderBody = () => {
    if (status === 'loading') {
      return (
        <ul className={styles.list} aria-busy="true" aria-label="Loading holidays">
          {SKELETON_ROWS.map((row) => (
            <li key={row} className={styles.skeletonRow}>
              <div className={`${styles.skeleton} ${styles.skeletonLeaf}`} />
              <div className={styles.skeletonLines}>
                <div className={`${styles.skeleton} ${styles.skeletonLine} ${styles.skeletonLineWide}`} />
                <div className={`${styles.skeleton} ${styles.skeletonLine} ${styles.skeletonLineNarrow}`} />
              </div>
            </li>
          ))}
        </ul>
      );
    }

    if (status === 'error') {
      return (
        <div className={styles.state} role="alert">
          <span className={`${styles.stateIcon} ${styles.stateIconDanger}`}>
            <RotateCw size={24} />
          </span>
          <h3 className={styles.stateTitle}>Couldn’t load holidays</h3>
          <p className={styles.stateText}>Check your connection and try again.</p>
          <button type="button" className="btn btn-secondary" onClick={() => fetchHolidays()}>
            <RotateCw size={16} />
            <span>Try again</span>
          </button>
        </div>
      );
    }

    if (items.length === 0) {
      return (
        <div className={styles.state}>
          <span className={styles.stateIcon}>
            <CalendarPlus size={24} />
          </span>
          <h3 className={styles.stateTitle}>No company holidays yet</h3>
          <p className={styles.stateText}>
            Add holidays so employees aren’t marked incomplete on those dates.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <CalendarPlus size={16} />
            <span>Add holiday</span>
          </button>
        </div>
      );
    }

    if (groups.length === 0) {
      return (
        <div className={styles.state}>
          <span className={styles.stateIcon}>
            <SearchX size={24} />
          </span>
          <h3 className={styles.stateTitle}>No matching holidays</h3>
          <p className={styles.stateText}>Try a different search or show all holidays.</p>
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            <X size={16} />
            <span>Clear search</span>
          </button>
        </div>
      );
    }

    return groups.map(([month, monthItems]) => (
      <section key={month} aria-label={month}>
        <header className={styles.groupHead}>
          <h3 className={styles.groupTitle}>{month}</h3>
          <span className={styles.groupCount}>
            {monthItems.length} {monthItems.length === 1 ? 'holiday' : 'holidays'}
          </span>
        </header>
        <ul className={styles.list}>
          {monthItems.map((h) => {
            const tone = getTone(h.daysAway);
            const isConfirming = confirmId === h.id;
            const isRemoving = removingId === h.id;
            return (
              <li
                key={h.id}
                className={`${styles.item} ${tone === 'past' ? styles.itemPast : ''}`}
              >
                <div className={styles.leaf} aria-hidden="true">
                  <span className={styles.leafMonth}>{MONTH_SHORT.format(h.date)}</span>
                  <span className={styles.leafDay}>{h.date.getDate()}</span>
                </div>

                <div className={styles.itemBody}>
                  <h4 className={styles.itemName}>{h.holidayName}</h4>
                  <time className={styles.itemDate} dateTime={h.holidayDate.slice(0, 10)}>
                    {WEEKDAY.format(h.date)}, {formatDisplayDate(h.holidayDate)}
                  </time>
                  {h.description && <p className={styles.itemDesc}>{h.description}</p>}
                </div>

                <div className={styles.itemSide}>
                  <span className={`${styles.badge} ${BADGE_CLASS[tone]}`}>
                    {describeDays(h.daysAway)}
                  </span>

                  <div className={styles.actions}>
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className={styles.confirmBtn}
                          onClick={() => handleRemove(h.id)}
                          disabled={isRemoving}
                        >
                          {isRemoving ? (
                            <Loader2 size={16} className={styles.spin} />
                          ) : (
                            <Trash2 size={16} />
                          )}
                          <span>Remove</span>
                        </button>
                        <button
                          type="button"
                          className={styles.cancelBtn}
                          onClick={() => setConfirmId(null)}
                          disabled={isRemoving}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => setConfirmId(h.id)}
                        aria-label={`Remove ${h.holidayName}`}
                        title="Remove holiday"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    ));
  };

  const isReady = status === 'ready';

  return (
    <div className={styles.root}>
      <section className={styles.summary} aria-label="Holiday summary">
        <div className={styles.next}>
          <span className={styles.nextIcon}>
            <PartyPopper size={24} />
          </span>
          <div className={styles.nextBody}>
            <p className={styles.nextLabel}>Next company holiday</p>
            {nextHoliday ? (
              <>
                <h2 className={styles.nextName}>{nextHoliday.holidayName}</h2>
                <p className={styles.nextMeta}>
                  <span>{formatDisplayDate(nextHoliday.holidayDate)}</span>
                  <span className={styles.nextPill}>{describeDays(nextHoliday.daysAway)}</span>
                </p>
              </>
            ) : (
              <h2 className={styles.nextName}>{isReady ? 'None scheduled' : 'Loading…'}</h2>
            )}
          </div>
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statIcon}>
              <CalendarClock size={18} />
            </span>
            <div>
              <p className={styles.statValue}>{isReady ? upcomingCount : '–'}</p>
              <p className={styles.statLabel}>Upcoming</p>
            </div>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statIcon} ${styles.statIconMuted}`}>
              <History size={18} />
            </span>
            <div>
              <p className={styles.statValue}>{isReady ? pastCount : '–'}</p>
              <p className={styles.statLabel}>Past</p>
            </div>
          </div>
        </div>
      </section>

      <p className={styles.note}>
        <Info size={16} />
        <span>
          On company holidays and weekly off days, employees are not marked incomplete.
        </span>
      </p>

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search holidays"
            aria-label="Search holidays"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className={styles.filters} role="group" aria-label="Filter holidays">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`${styles.filter} ${filter === id ? styles.filterActive : ''}`}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              <span>{label}</span>
              {isReady && <span className={styles.filterCount}>{counts[id]}</span>}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`btn btn-primary ${styles.addBtn}`}
          onClick={() => setModalOpen(true)}
        >
          <CalendarPlus size={18} />
          <span>Add holiday</span>
        </button>
      </div>

      <div className={styles.panel}>{renderBody()}</div>

      <Modal isOpen={modalOpen} onClose={closeModal} title="Add company holiday">
        <form onSubmit={handleAdd} className={styles.form}>
          <div className="form-group">
            <label className="form-label" htmlFor="holiday-name">
              Holiday name
            </label>
            <input
              id="holiday-name"
              type="text"
              className="input-field"
              value={form.name}
              onChange={handleField('name')}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="holiday-date">
              Holiday date
            </label>
            <input
              id="holiday-date"
              type="date"
              className="input-field"
              value={form.date}
              onChange={handleField('date')}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="holiday-description">
              Description (optional)
            </label>
            <textarea
              id="holiday-description"
              className="textarea-field"
              rows={2}
              value={form.description}
              onChange={handleField('description')}
            />
          </div>
          <div className={styles.formActions}>
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? (
                <Loader2 size={16} className={styles.spin} />
              ) : (
                <CalendarCheck size={16} />
              )}
              <span>{submitting ? 'Saving…' : 'Save holiday'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}