'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  History,
  BarChart3,
  CalendarDays,
  Settings,
  LogOut,
  Loader2,
  X,
  Activity,
  type LucideIcon,
} from 'lucide-react';
import { SessionUser } from '@/types';
import styles from './Sidebar.module.css';

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const ADMIN_NAV: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Tracking',
    items: [
      { label: 'Employees', href: '/admin/employees', icon: Users },
      { label: 'Daily Work Reports', href: '/admin/reports', icon: ClipboardList },
      { label: 'Work History', href: '/admin/history', icon: History },
      { label: 'Work Calendar', href: '/admin/calendar', icon: CalendarDays },
    ],
  },
  {
    title: 'System',
    items: [{ label: 'Settings', href: '/admin/settings', icon: Settings }],
  },
];

const EMPLOYEE_NAV: NavGroup[] = [
  {
    title: 'My Work',
    items: [
      { label: 'Dashboard', href: '/employee/dashboard', icon: LayoutDashboard },
      { label: 'My Reports', href: '/employee/reports', icon: ClipboardList },
      { label: 'Work History', href: '/employee/history', icon: History },
      { label: 'Settings', href: '/employee/settings', icon: Settings },
    ],
  },
];

interface SidebarProps {
  user: SessionUser;
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ user, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const isAdmin = user.role === 'ADMIN';
  const groups = isAdmin ? ADMIN_NAV : EMPLOYEE_NAV;

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Close on Escape + lock body scroll while the drawer is open
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      {isOpen && <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />}

      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <Activity size={20} strokeWidth={2.4} />
          </div>
          <div className={styles.brandText}>
            <span className={styles.brandTitle}>Employee Worklog</span>
            <span className={styles.brandSub}>{isAdmin ? 'Admin Console' : 'Employee Portal'}</span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Main navigation">
          {groups.map((group) => (
            <div key={group.title} className={styles.group}>
              <span className={styles.groupTitle}>{group.title}</span>
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={onClose}
                  >
                    <Icon size={18} className={styles.navIcon} />
                    <span className={styles.navLabel}>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={styles.footer}>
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
            disabled={loggingOut}
            title="Logout"
            aria-label="Logout"
          >
            {loggingOut ? <Loader2 size={18} className={styles.spin} /> : <LogOut size={18} />}
          </button>
        </div>
      </aside>
    </>
  );
}