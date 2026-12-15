'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  Clock,
  Globe,
  Hourglass,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Sunrise,
  Sunset,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { WorkdaySettingsDTO } from '@/types';
import { useToast } from '@/components/common/ToastProvider';
import styles from './AdminSettings.module.css';

const EDITABLE_KEYS = [
  'companyName',
  'timezone',
  'startTime',
  'endTime',
  'allowLateSubmissions',
  'allowPreviousDateReports',
  'allowReportEditing',
  'lateSubmissionDeadlineHours',
] as const;

type EditableKey = (typeof EDITABLE_KEYS)[number];
type RuleKey = 'allowLateSubmissions' | 'allowPreviousDateReports' | 'allowReportEditing';

const RULES: ReadonlyArray<{
  key: RuleKey;
  icon: LucideIcon;
  title: string;
  description: string;
}> = [
    {
      key: 'allowLateSubmissions',
      icon: CalendarClock,
      title: 'Late submissions',
      description: 'Employees can submit after the workday ends.',
    },
    {
      key: 'allowPreviousDateReports',
      icon: CalendarDays,
      title: 'Previous-date reports',
      description: 'Employees can file a report for an earlier day.',
    },
    {
      key: 'allowReportEditing',
      icon: Pencil,
      title: 'Report editing',
      description: 'Employees can edit a report after submitting it.',
    },
  ];

const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

function getTimezones(current: string): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const list = intl.supportedValuesOf?.('timeZone') ?? FALLBACK_TIMEZONES;
  return list.includes(current) ? list : [current, ...list];
}

function getDuration(start: string, end: string): string {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return '—';
  let minutes = eh * 60 + em - (sh * 60 + sm);
  if (minutes <= 0) minutes += 24 * 60;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

interface ToggleProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}

function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={styles.switch}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.switchThumb} />
    </button>
  );
}

export function AdminSettingsClient() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<WorkdaySettingsDTO | null>(null);
  const [saved, setSaved] = useState<WorkdaySettingsDTO | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await fetch('/api/admin/settings');
      if (!res.ok) throw new Error('Request failed');
      const data = await res.json();
      if (!data.settings) throw new Error('No settings');
      setSettings(data.settings);
      setSaved(data.settings);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isDirty = useMemo(
    () => !!settings && !!saved && EDITABLE_KEYS.some((key) => settings[key] !== saved[key]),
    [settings, saved]
  );

  const timezones = useMemo(() => getTimezones(settings?.timezone ?? ''), [settings?.timezone]);

  const update = <K extends EditableKey>(key: K, value: WorkdaySettingsDTO[K]) =>
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));

  const handleReset = () => setSettings(saved);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings || !isDirty) return;

    const payload = Object.fromEntries(EDITABLE_KEYS.map((key) => [key, settings[key]]));
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Request failed');
      setSaved(settings);
      showToast('Settings saved successfully', 'success');
    } catch {
      showToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className={styles.page} aria-busy="true" aria-live="polite">
        <div className={`${styles.skeleton} ${styles.skeletonHeader}`} />
        <div className={styles.layout}>
          <div className={styles.column}>
            <div className={`${styles.skeleton} ${styles.skeletonCard}`} />
            <div className={`${styles.skeleton} ${styles.skeletonCard}`} />
          </div>
          <div className={`${styles.skeleton} ${styles.skeletonSummary}`} />
        </div>
      </div>
    );
  }

  if (status === 'error' || !settings) {
    return (
      <div className={styles.page}>
        <div className={styles.errorState} role="alert">
          <span className={`${styles.iconBadge} ${styles.iconDanger}`}>
            <AlertCircle size={22} />
          </span>
          <h2 className={styles.errorTitle}>Couldn’t load settings</h2>
          <p className={styles.muted}>Check your connection and try again.</p>
          <button type="button" className={styles.btnPrimary} onClick={load}>
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      </div>
    );
  }

  const enabledCount = RULES.filter((rule) => settings[rule.key]).length;

  return (
    <form className={styles.page} onSubmit={handleSave} noValidate>
      <header className={styles.header}>
        <span className={styles.iconBadge}>
          <Settings size={22} />
        </span>
        <div>
          <h1 className={styles.title}>Workday settings</h1>
          <p className={styles.muted}>
            Set working hours and decide how employees submit their daily reports.
          </p>
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.column}>
          {/* Company */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>
              <Building2 size={18} /> Company
            </h2>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="companyName">
                Company name
              </label>
              <input
                id="companyName"
                type="text"
                className={styles.input}
                value={settings.companyName}
                onChange={(e) => update('companyName', e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="timezone">
                Timezone
              </label>
              <div className={styles.inputIcon}>
                <Globe size={16} />
                <select
                  id="timezone"
                  className={`${styles.input} ${styles.inputWithIcon}`}
                  value={settings.timezone}
                  onChange={(e) => update('timezone', e.target.value)}
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Working hours */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>
              <Clock size={18} /> Working hours
            </h2>

            <div className={styles.timeGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="startTime">
                  Workday starts
                </label>
                <div className={styles.inputIcon}>
                  <Sunrise size={16} />
                  <input
                    id="startTime"
                    type="time"
                    className={`${styles.input} ${styles.inputWithIcon}`}
                    value={settings.startTime}
                    onChange={(e) => update('startTime', e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="endTime">
                  Workday ends
                </label>
                <div className={styles.inputIcon}>
                  <Sunset size={16} />
                  <input
                    id="endTime"
                    type="time"
                    className={`${styles.input} ${styles.inputWithIcon}`}
                    value={settings.endTime}
                    onChange={(e) => update('endTime', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Report rules */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>
              <CalendarClock size={18} /> Report rules
            </h2>

            <ul className={styles.ruleList}>
              {RULES.map(({ key, icon: Icon, title, description }) => (
                <li key={key} className={styles.rule}>
                  <span className={styles.ruleIcon}>
                    <Icon size={18} />
                  </span>
                  <div className={styles.ruleText}>
                    <span className={styles.ruleTitle}>{title}</span>
                    <span className={styles.muted}>{description}</span>
                  </div>
                  <Toggle
                    label={title}
                    checked={settings[key]}
                    onChange={(value) => update(key, value)}
                  />
                </li>
              ))}
            </ul>

            {settings.allowLateSubmissions && (
              <div className={styles.deadline}>
                <label className={styles.label} htmlFor="lateDeadline">
                  <Hourglass size={16} /> Late submission window
                </label>
                <div className={styles.deadlineControl}>
                  <input
                    id="lateDeadline"
                    type="number"
                    min={1}
                    max={72}
                    inputMode="numeric"
                    className={styles.input}
                    value={settings.lateSubmissionDeadlineHours}
                    onChange={(e) =>
                      update('lateSubmissionDeadlineHours', Number(e.target.value) || 0)
                    }
                  />
                  <span className={styles.muted}>hours after the workday ends</span>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Live summary */}
        <aside className={styles.summary} aria-label="Settings summary">
          <h2 className={styles.cardTitle}>Summary</h2>
          <p className={styles.summaryName}>{settings.companyName || 'Your company'}</p>

          <dl className={styles.summaryStats}>
            <div className={styles.stat}>
              <dt className={styles.muted}>Hours</dt>
              <dd className={styles.statValue}>
                {settings.startTime} – {settings.endTime}
              </dd>
            </div>
            <div className={styles.stat}>
              <dt className={styles.muted}>Length</dt>
              <dd className={styles.statValue}>
                {getDuration(settings.startTime, settings.endTime)}
              </dd>
            </div>
            <div className={`${styles.stat} ${styles.statWide}`}>
              <dt className={styles.muted}>Timezone</dt>
              <dd className={styles.statValue}>{settings.timezone.replace(/_/g, ' ')}</dd>
            </div>
          </dl>

          <p className={styles.summaryHeading}>
            {enabledCount} of {RULES.length} rules on
          </p>
          <ul className={styles.summaryRules}>
            {RULES.map(({ key, title }) => {
              const on = settings[key];
              return (
                <li key={key} className={styles.summaryRule}>
                  <span className={`${styles.pill} ${on ? styles.pillOn : styles.pillOff}`}>
                    {on ? <Check size={12} /> : <X size={12} />}
                  </span>
                  <span className={on ? undefined : styles.muted}>{title}</span>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      <div className={`${styles.saveBar} ${isDirty ? styles.saveBarActive : ''}`}>
        <span className={styles.saveStatus} aria-live="polite">
          {isDirty ? (
            <>
              <span className={styles.dot} /> Unsaved changes
            </>
          ) : (
            <>
              <Check size={16} /> All changes saved
            </>
          )}
        </span>
        <div className={styles.saveActions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={handleReset}
            disabled={!isDirty || saving}
          >
            <RotateCcw size={16} /> Reset
          </button>
          <button type="submit" className={styles.btnPrimary} disabled={!isDirty || saving}>
            {saving ? <Loader2 size={16} className={styles.spin} /> : <Save size={16} />}
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
}