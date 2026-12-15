'use client';

import { useEffect, useState } from 'react';
import { Menu, Clock, CalendarDays, ChevronRight } from 'lucide-react';
import { IST_TIMEZONE } from '@/lib/utils/timezone';
import styles from './Header.module.css';

interface HeaderProps {
  title: string;
  breadcrumb?: string;
  onToggleSidebar: () => void;
}

// Created once, not on every tick
const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIMEZONE,
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

export function Header({ title, breadcrumb, onToggleSidebar }: HeaderProps) {
  // null on first render keeps server and client HTML identical (no hydration mismatch)
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
        >
          <Menu size={20} />
        </button>

        <div className={styles.titleWrap}>
          {breadcrumb && (
            <div className={styles.breadcrumb}>
              <span>{breadcrumb}</span>
              <ChevronRight size={12} aria-hidden="true" />
              <span className={styles.breadcrumbCurrent}>{title}</span>
            </div>
          )}
          <h1 className={styles.title}>{title}</h1>
        </div>
      </div>

      {now && (
        <div className={styles.clock} role="timer" aria-label="Current time in India">
          <Clock size={16} className={styles.clockIcon} aria-hidden="true" />
          <div className={styles.clockText}>
            <span className={styles.time}>
              {timeFormatter.format(now)} <span className={styles.tz}>IST</span>
            </span>
            <span className={styles.date}>
              <CalendarDays size={12} aria-hidden="true" />
              {dateFormatter.format(now)}
            </span>
          </div>
        </div>
      )}
    </header>
  );
}