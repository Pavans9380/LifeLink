import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, TrendingUp } from 'lucide-react';

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Computing PostgreSQL supply &amp; demand analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Predictive Supply &amp; Demand Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Database-driven blood group replenishment insights, regional demand, and shortage alerts
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950">
        <TrendingUp className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
        <span>
          <strong>Forecast Estimate Notice:</strong> {data?.disclaimer}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#172554] mb-4">
            Current Supply vs. Estimated 30-Day Demand (Units)
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.supplyVsDemand || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bloodGroup" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="supplyUnits" name="Current Supply" fill="#172554" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="estimated30DayDemand"
                  name="Estimated 30d Demand"
                  fill="#C62828"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#172554] mb-4">
            Stock by Blood Component
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.componentBreakdown || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="component" type="category" width={115} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="units" name="Available Units" fill="#16A34A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-base font-bold text-[#172554] mb-3">
            Replenishment Priority Matrix
          </h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2">Group</th>
                <th className="py-2 text-right">Supply</th>
                <th className="py-2 text-right">Est. Demand</th>
                <th className="py-2 text-right">Shortage Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.supplyVsDemand || []).map((row: any) => (
                <tr key={row.bloodGroup}>
                  <td className="py-2 font-bold text-[#C62828]">{row.bloodGroup}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{row.supplyUnits}</td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {row.estimated30DayDemand}
                  </td>
                  <td className="py-2 text-right font-semibold">
                    <span
                      className={
                        row.shortageRisk === 'High'
                          ? 'text-red-700'
                          : row.shortageRisk === 'Moderate'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }
                    >
                      {row.shortageRisk}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#172554]">
            Regional Demand &amp; Low-Stock Alerts
          </h3>
          <div className="space-y-2 text-xs">
            {(data?.regionalDemand || []).map((c: any) => (
              <div key={c.city} className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-medium text-slate-800">{c.city}</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {c.requests} requests · {c.units} units
                </span>
              </div>
            ))}
          </div>
          {(data?.shortageAlerts || []).length > 0 && (
            <div className="pt-2 space-y-1.5">
              <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" />
                Active Batch Alerts
              </p>
              {data.shortageAlerts.map((a: any) => (
                <p key={a.id} className="text-xs text-slate-600">
                  {a.batchCode} · {a.bloodGroup} {a.componentType} ({a.unitsAvailable} units, {a.status})
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
