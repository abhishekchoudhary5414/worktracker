'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/Logout';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import AssignmentIcon from '@mui/icons-material/Assignment';
import HistoryIcon from '@mui/icons-material/History';
import BarChartIcon from '@mui/icons-material/BarChart';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import SettingsIcon from '@mui/icons-material/Settings';
import { SessionUser } from '@/types';
import { IST_TIMEZONE } from '@/lib/utils/timezone';
import styles from './DashboardLayout.module.css';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: <DashboardIcon fontSize="small" /> },
  { label: 'Employees', href: '/admin/employees', icon: <PeopleIcon fontSize="small" /> },
  { label: 'Daily Work Reports', href: '/admin/reports', icon: <AssignmentIcon fontSize="small" /> },
  { label: 'Work History', href: '/admin/history', icon: <HistoryIcon fontSize="small" /> },
  { label: 'Analytics', href: '/admin/analytics', icon: <BarChartIcon fontSize="small" /> },
  { label: 'Work Calendar', href: '/admin/calendar', icon: <CalendarMonthIcon fontSize="small" /> },
  { label: 'Settings', href: '/admin/settings', icon: <SettingsIcon fontSize="small" /> },
];

const EMPLOYEE_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/employee/dashboard', icon: <DashboardIcon fontSize="small" /> },
  { label: 'My Reports', href: '/employee/reports', icon: <AssignmentIcon fontSize="small" /> },
  { label: 'Work History', href: '/employee/history', icon: <HistoryIcon fontSize="small" /> },
];

interface DashboardLayoutProps {
  user: SessionUser;
  title: string;
  breadcrumb?: string;
  children: React.ReactNode;
}

export function DashboardLayout({
  user,
  title,
  breadcrumb,
  children,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [nowText, setNowText] = useState<{ date: string; time: string }>({
    date: '',
    time: '',
  });

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const date = new Intl.DateTimeFormat('en-IN', {
        timeZone: IST_TIMEZONE,
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(now);
      const time = new Intl.DateTimeFormat('en-IN', {
        timeZone: IST_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(now);
      setNowText({ date, time });
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const navItems = user.role === 'ADMIN' ? ADMIN_NAV : EMPLOYEE_NAV;

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={styles.shell}>
      {sidebarOpen && (
        <div
          className={styles.backdrop}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}
      >
        <div className={styles.brand}>
          <div className={styles.brandIcon}>W</div>
          <div className={styles.brandText}>
            <span className={styles.brandTitle}>Employee Worklog</span>
            <span className={styles.brandSub}>
              {user.role === 'ADMIN' ? 'Admin Console' : 'Employee Portal'}
            </span>
          </div>
        </div>

        <nav className={styles.nav} aria-label="Main navigation">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userMini}>
            <div className={styles.avatar}>{initials}</div>
            <div className={styles.userMeta}>
              <span className={styles.userName}>{user.name}</span>
              <span className={styles.userRole}>{user.designation}</span>
            </div>
          </div>
          <button
            type="button"
            className={styles.logoutBtn}
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
          >
            <LogoutIcon fontSize="small" />
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.menuBtn}
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              <MenuIcon fontSize="small" />
            </button>
            <div>
              <h1 className={styles.pageTitle}>{title}</h1>
              {breadcrumb && <div className={styles.breadcrumb}>{breadcrumb}</div>}
            </div>
          </div>

          <div className={styles.headerRight}>
            {nowText.date && (
              <div className={styles.clockBox}>
                <span className={styles.clockTime}>{nowText.time} IST</span>
                <span>{nowText.date}</span>
              </div>
            )}
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
