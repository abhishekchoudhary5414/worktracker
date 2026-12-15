'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { addDaysToDateString, getISTDateString } from '@/lib/utils/timezone';

interface AnalyticsData {
  from: string;
  to: string;
  totalReports: number;
  lateReports: number;
  activeEmployees: number;
  dailyTrends: Array<{ date: string; submitted: number; late: number }>;
  employeeComparison: Array<{ name: string; reports: number }>;
}

export function AdminAnalyticsClient() {
  const today = getISTDateString();
  const [from, setFrom] = useState(addDaysToDateString(today, -13));
  const [to, setTo] = useState(today);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/analytics?from=${from}&to=${to}`)
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [from, to]);

  return (
    <div>
      <div
        className="card"
        style={{
          padding: 16,
          marginBottom: 20,
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <label className="form-label">From:</label>
        <input
          type="date"
          className="input-field"
          style={{ width: 'auto' }}
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <label className="form-label">To:</label>
        <input
          type="date"
          className="input-field"
          style={{ width: 'auto' }}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>

      {loading || !data ? (
        <div className="card" style={{ padding: 32 }}>Loading analytics...</div>
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div className="card" style={{ padding: 18 }}>
              <div style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>
                Total Reports Submitted
              </div>
              <div style={{ fontSize: '1.625rem', fontWeight: 700, marginTop: 6 }}>
                {data.totalReports}
              </div>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <div style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>
                Late Submissions
              </div>
              <div style={{ fontSize: '1.625rem', fontWeight: 700, marginTop: 6 }}>
                {data.lateReports}
              </div>
            </div>
            <div className="card" style={{ padding: 18 }}>
              <div style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>
                Active Employees
              </div>
              <div style={{ fontSize: '1.625rem', fontWeight: 700, marginTop: 6 }}>
                {data.activeEmployees}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
              gap: 20,
            }}
          >
            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 16 }}>
                Daily Submission Trends
              </h2>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={data.dailyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAE7" />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="submitted" fill="#315C4B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="late" fill="#D99A32" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 16 }}>
                Employee-wise Submission Comparison
              </h2>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={data.employeeComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAE7" />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="reports" fill="#557C68" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
