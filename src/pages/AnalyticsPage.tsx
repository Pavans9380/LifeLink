import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import type { AnalyticsSummary } from '../types';

const PIE_COLORS = ['#C62828', '#D97706', '#16A34A'];

export function AnalyticsPage() {
  const { apiFetch, dataVersion } = useAuth();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<AnalyticsSummary>('/api/analytics')
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, dataVersion]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold text-[#172554]">Supply, Demand & Emergency Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Live SQLite metrics tracking blood bank stock against emergency SOS demand and monthly donor mobilization.
        </p>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Inventory Units</div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
            {data.totals.totalUnits}
          </div>
          <div className="mt-1 text-xs text-slate-500">{data.totals.verifiedHospitals} verified banks</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Logged Donations</div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
            {data.totals.totalDonations}
          </div>
          <div className="mt-1 text-xs text-slate-500">{data.totals.verifiedDonors} verified donors</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">SOS Fulfillment Rate</div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#16A34A] tabular-nums">
            {data.totals.fulfillmentRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500">{data.totals.fulfilledSos} fulfilled requests</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active SOS Queue</div>
          <div className="mt-2 font-mono text-3xl font-bold text-[#C62828] tabular-nums">
            {data.totals.openSos + data.totals.respondingSos}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.totals.openSos} open · {data.totals.respondingSos} responding
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Supply vs Demand BarChart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="text-base font-bold text-[#172554]">Blood Supply vs. Emergency Demand by Group</h2>
          <p className="mt-0.5 text-xs text-slate-500">Current bank stock compared against active SOS unit requirements</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.supplyVsDemand}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bloodGroup" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="supplyUnits" name="Available Supply (Units)" fill="#172554" radius={[4, 4, 0, 0]} />
                <Bar dataKey="demandUnits" name="Active Demand (Units)" fill="#C62828" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* SOS Breakdown PieChart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-[#172554]">SOS Request Lifecycle Split</h2>
          <p className="mt-0.5 text-xs text-slate-500">Distribution of Open, Donor Responding, and Fulfilled cases</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.sosBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {data.sosBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Donation Trends AreaChart */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-[#172554]">6-Month Voluntary Donations & Emergency Fulfillment</h2>
        <p className="mt-0.5 text-xs text-slate-500">Regional network mobilization trend across Karnataka blood centers</p>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.monthlyDonations}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="donations"
                name="Total Voluntary Donations"
                stroke="#172554"
                fill="#172554"
                fillOpacity={0.14}
              />
              <Area
                type="monotone"
                dataKey="emergencyFulfilled"
                name="SOS Requests Fulfilled"
                stroke="#16A34A"
                fill="#16A34A"
                fillOpacity={0.2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
