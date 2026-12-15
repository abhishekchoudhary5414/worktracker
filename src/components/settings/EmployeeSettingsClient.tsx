'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useToast } from '@/components/common/ToastProvider';
import styles from './EmployeeSettings.module.css';

const MIN_LENGTH = 6;

type FieldKey = 'current' | 'next' | 'confirm';

const FIELDS: ReadonlyArray<{
  key: FieldKey;
  label: string;
  icon: LucideIcon;
  autoComplete: string;
  placeholder?: string;
}> = [
    { key: 'current', label: 'Current password', icon: Lock, autoComplete: 'current-password' },
    {
      key: 'next',
      label: 'New password',
      icon: KeyRound,
      autoComplete: 'new-password',
      placeholder: `At least ${MIN_LENGTH} characters`,
    },
    { key: 'confirm', label: 'Confirm new password', icon: ShieldCheck, autoComplete: 'new-password' },
  ];

const EMPTY: Record<FieldKey, string> = { current: '', next: '', confirm: '' };
const HIDDEN: Record<FieldKey, boolean> = { current: false, next: false, confirm: false };

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'] as const;
const STRENGTH_CLASSES = ['', 'levelWeak', 'levelFair', 'levelGood', 'levelStrong'] as const;

function getStrength(password: string): number {
  if (password.length < MIN_LENGTH) return 0;
  const extras = [
    password.length >= 10,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  return Math.min(4, 1 + extras);
}

export function EmployeeSettingsClient() {
  const { showToast } = useToast();
  const [values, setValues] = useState(EMPTY);
  const [visible, setVisible] = useState(HIDDEN);
  const [saving, setSaving] = useState(false);

  const { current, next, confirm } = values;

  const checks = useMemo(
    () => [
      { label: `At least ${MIN_LENGTH} characters`, ok: next.length >= MIN_LENGTH },
      { label: 'Different from current password', ok: next.length > 0 && next !== current },
      { label: 'Matches confirmation', ok: confirm.length > 0 && next === confirm },
    ],
    [current, next, confirm]
  );

  const strength = getStrength(next);
  const canSubmit = !!current && checks.every((c) => c.ok) && !saving;

  const setValue = (key: FieldKey, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const toggleVisible = (key: FieldKey) =>
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSaving(true);
    try {
      const res = await fetch('/api/employee/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(data.error || 'Failed to update password', 'error');
        return;
      }
      showToast('Password updated successfully', 'success');
      setValues(EMPTY);
      setVisible(HIDDEN);
    } catch {
      showToast('Network error', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.iconBadge}>
          <ShieldCheck size={22} />
        </span>
        <div>
          <h1 className={styles.title}>Password &amp; security</h1>
          <p className={styles.muted}>Update your password to keep your account safe.</p>
        </div>
      </header>

      <div className={styles.layout}>
        <form className={styles.card} onSubmit={handleSubmit} noValidate>
          <h2 className={styles.cardTitle}>
            <KeyRound size={18} /> Change password
          </h2>

          {FIELDS.map(({ key, label, icon: Icon, autoComplete, placeholder }) => (
            <div key={key} className={styles.field}>
              <label className={styles.label} htmlFor={`pw-${key}`}>
                {label}
              </label>
              <div className={styles.inputWrap}>
                <Icon size={16} className={styles.leadIcon} />
                <input
                  id={`pw-${key}`}
                  type={visible[key] ? 'text' : 'password'}
                  className={styles.input}
                  autoComplete={autoComplete}
                  placeholder={placeholder}
                  value={values[key]}
                  onChange={(e) => setValue(key, e.target.value)}
                  required
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => toggleVisible(key)}
                  aria-label={`${visible[key] ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
                  aria-pressed={visible[key]}
                >
                  {visible[key] ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {key === 'next' && next && (
                <div className={styles.strength} aria-live="polite">
                  <div className={`${styles.bars} ${styles[STRENGTH_CLASSES[strength]] ?? ''}`}>
                    {[1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className={`${styles.bar} ${n <= strength ? styles.barOn : ''}`}
                      />
                    ))}
                  </div>
                  <span className={styles.strengthLabel}>
                    {strength ? STRENGTH_LABELS[strength] : 'Too short'}
                  </span>
                </div>
              )}
            </div>
          ))}

          <div className={styles.actions}>
            <button type="submit" className={styles.btnPrimary} disabled={!canSubmit}>
              {saving ? <Loader2 size={16} className={styles.spin} /> : <ShieldCheck size={16} />}
              {saving ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>

        <aside className={styles.aside} aria-label="Password checklist">
          <h2 className={styles.cardTitle}>Checklist</h2>
          <ul className={styles.checkList}>
            {checks.map(({ label, ok }) => (
              <li key={label} className={styles.checkItem}>
                <span className={`${styles.pill} ${ok ? styles.pillOn : styles.pillOff}`}>
                  {ok ? <Check size={12} /> : <X size={12} />}
                </span>
                <span className={ok ? undefined : styles.muted}>{label}</span>
              </li>
            ))}
          </ul>
          <p className={styles.tip}>
            Tip: mix upper and lower case letters, numbers and symbols for a stronger password.
          </p>
        </aside>
      </div>
    </div>
  );
}