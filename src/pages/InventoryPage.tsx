import React, { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../lib/compatibility';
import type { BloodComponent, BloodGroup, InventoryItem } from '../types';

export function InventoryPage({ onGoAuth }: { onGoAuth: () => void }) {
  const { user, apiFetch, dataVersion, bumpDataVersion, demoLogin } = useAuth();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const [onlyAlerts, setOnlyAlerts] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Add batch form state
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [component, setComponent] = useState<BloodComponent>('Packed RBC');
  const [units, setUnits] = useState<number>(6);
  const [expiryDate, setExpiryDate] = useState<string>(() => {
    const d = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });

  const canManageAll = user?.role === 'admin';
  const canManageOwn = user?.role === 'hospital';

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ items: InventoryItem[] }>('/api/inventory')
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load inventory.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, dataVersion]);

  const canEditRow = (item: InventoryItem) => {
    if (canManageAll) return true;
    if (canManageOwn && user?.hospital?.id === item.hospitalId) return true;
    return false;
  };

  const handleAdjustUnits = async (id: number, delta: number) => {
    setError('');
    setFeedback('');
    try {
      await apiFetch(`/api/inventory/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ delta }),
      });
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to update stock units.');
    }
  };

  const handleDeleteBatch = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/api/inventory/${id}`, { method: 'DELETE' });
      setFeedback('Batch removed from inventory.');
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to remove batch.');
    }
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiFetch('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup,
          component,
          units,
          expiryDate,
          hospitalId: user?.hospital?.id,
        }),
      });
      setFeedback(`Added ${units} unit(s) of ${bloodGroup} (${component}).`);
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to add inventory batch.');
    }
  };

  const filtered = items
    .filter((i) => (groupFilter === 'All' ? true : i.bloodGroup === groupFilter))
    .filter((i) => (!onlyAlerts ? true : i.isLowStock || i.isExpiringSoon));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Blood Bank Inventory Manager</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track live unit counts, low-stock warnings (≤ 4 units), and 7-day expiration alerts across verified banks.
          </p>
        </div>

        {!canManageAll && !canManageOwn && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => demoLogin('hospital')}
              className="rounded-lg bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 whitespace-nowrap"
            >
              Demo Login as Hospital to Edit Stock
            </button>
            {!user && (
              <button
                type="button"
                onClick={onGoAuth}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Sign In
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#C62828]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#16A34A]">
          {feedback}
        </div>
      )}

      {(canManageAll || canManageOwn) && (
        <form onSubmit={handleAddBatch} className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-[#172554]">Log New Blood Component Batch</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Blood Group</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Component</label>
              <select
                value={component}
                onChange={(e) => setComponent(e.target.value as BloodComponent)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Packed RBC">Packed RBC</option>
                <option value="Whole Blood">Whole Blood</option>
                <option value="Platelets">Platelets</option>
                <option value="Plasma">Plasma</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Units</label>
              <input
                type="number"
                min={1}
                max={200}
                value={units}
                onChange={(e) => setUnits(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Expiry Date</label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-[#172554] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"
              >
                Add Batch
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Filter Group:</span>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900"
          >
            <option value="All">All Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={onlyAlerts}
            onChange={(e) => setOnlyAlerts(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#C62828]"
          />
          <span>Show only Low Stock / Expiring Soon</span>
        </label>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading inventory...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Blood Bank</th>
                  <th className="px-4 py-3 font-semibold">Group</th>
                  <th className="px-4 py-3 font-semibold">Component</th>
                  <th className="px-4 py-3 font-semibold text-right">Units</th>
                  <th className="px-4 py-3 font-semibold text-right">Expiry Date</th>
                  <th className="px-4 py-3 font-semibold">Condition</th>
                  <th className="px-4 py-3 font-semibold text-right">Stock Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const editable = canEditRow(item);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{item.hospitalName}</div>
                        <div className="text-slate-500">{item.city}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-sm font-bold text-[#C62828]">{item.bloodGroup}</td>
                      <td className="px-4 py-3 text-slate-700">{item.component}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {item.units}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {item.expiryDate}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {item.isLowStock ? (
                          <span className="text-[#C62828]">Low Stock</span>
                        ) : item.isExpiringSoon ? (
                          <span className="text-[#D97706]">Expiring Soon</span>
                        ) : (
                          <span className="text-[#16A34A]">Available</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {editable ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdjustUnits(item.id, -1)}
                              disabled={item.units <= 0}
                              title="Dispatch 1 unit"
                              className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustUnits(item.id, 1)}
                              title="Add 1 unit"
                              className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBatch(item.id)}
                              title="Remove batch"
                              className="rounded border border-slate-200 p-1.5 text-slate-500 hover:border-red-300 hover:text-[#C62828]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">View only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
