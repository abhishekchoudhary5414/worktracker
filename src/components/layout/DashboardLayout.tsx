'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowUp } from 'lucide-react';
import { SessionUser } from '@/types';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import styles from './DashboardLayout.module.css';

interface DashboardLayoutProps {
  user: SessionUser;
  title: string;
  breadcrumb?: string;
  children: ReactNode;
}

export function DashboardLayout({ user, title, breadcrumb, children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);

  // Stable references so Sidebar's effects don't re-subscribe on every render
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const toggleSidebar = useCallback(() => setSidebarOpen((v) => !v), []);

  useEffect(() => {
    // If the screen grows to desktop while the drawer is open, close it
    // (this also releases the body scroll lock)
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => e.matches && setSidebarOpen(false);
    desktop.addEventListener('change', onChange);

    // Show the "back to top" button after scrolling down
    const onScroll = () => setShowTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      desktop.removeEventListener('change', onChange);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>

      <Sidebar user={user} isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className={styles.main}>
        <Header title={title} breadcrumb={breadcrumb} onToggleSidebar={toggleSidebar} />

        <main id="main-content" className={styles.content}>
          {children}
        </main>
      </div>

      <button
        type="button"
        className={`${styles.topBtn} ${showTop ? styles.topBtnVisible : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        tabIndex={showTop ? 0 : -1}
      >
        <ArrowUp size={18} />
      </button>
    </div>
  );
}