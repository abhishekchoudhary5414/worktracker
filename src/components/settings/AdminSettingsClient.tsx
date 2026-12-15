'use client';

import React, { useEffect, useState } from 'react';
import { WorkdaySettingsDTO } from '@/types';
import { useToast } from '@/components/common/ToastProvider';

export function AdminSettingsClient() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<WorkdaySettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: settings.companyName,
          timezone: settings.timezone,
          startTime: settings.startTime,
          endTime: settings.endTime,
          allowLateSubmissions: settings.allowLateSubmissions,
          allowPreviousDateReports: settings.allowPreviousDateReports,
          allowReportEditing: settings.allowReportEditing,
          lateSubmissionDeadlineHours: settings.lateSubmissionDeadlineHours,
        }),
      });
      if (res.ok) {
        showToast('Settings saved successfully', 'success');
      } else {
        showToast('Failed to save settings', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return <div className="card" style={{ padding: 32 }}>Loading settings...</div>;
  }

  return (
    <form
      onSubmit={handleSave}
      className="card"
      style={{ padding: 24, maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 18 }}
    >
      <div className="form-group">
        <label className="form-label">Company Name</label>
        <input
          type="text"
          className="input-field"
          value={settings.companyName}
          onChange={(e) =>
            setSettings({ ...settings, companyName: e.target.value })
          }
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Workday Start Time</label>
          <input
            type="time"
            className="input-field"
            value={settings.startTime}
            onChange={(e) =>
              setSettings({ ...settings, startTime: e.target.value })
            }
          />
        </div>
        <div className="form-group">
          <label className="form-label">Workday End Time</label>
          <input
            type="time"
            className="input-field"
            value={settings.endTime}
            onChange={(e) =>
              setSettings({ ...settings, endTime: e.target.value })
            }
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Timezone</label>
        <input
          type="text"
          className="input-field"
          value={settings.timezone}
          onChange={(e) =>
            setSettings({ ...settings, timezone: e.target.value })
          }
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.allowLateSubmissions}
            onChange={(e) =>
              setSettings({ ...settings, allowLateSubmissions: e.target.checked })
            }
          />
          <span>Allow Late Submissions</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.allowPreviousDateReports}
            onChange={(e) =>
              setSettings({
                ...settings,
                allowPreviousDateReports: e.target.checked,
              })
            }
          />
          <span>Allow Previous-Date Reports</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.allowReportEditing}
            onChange={(e) =>
              setSettings({ ...settings, allowReportEditing: e.target.checked })
            }
          />
          <span>Allow Employees to Edit Submitted Reports</span>
        </label>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
