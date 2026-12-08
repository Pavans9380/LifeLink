import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeftRight, Download, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../lib/compatibility';

export const InventoryPage: React.FC = () => {
  const { user, token, apiFetch } = useAuth();
  const [inventory, setInventory] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [filterGroup, setFilterGroup] = useState('All');
  const [filterComp, setFilterComp] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add batch form
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [componentType, setComponentType] = useState('Red Blood Cells');
  const [unitsAvailable, setUnitsAvailable] = useState(10);
  const [collectionDate, setCollectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 35 * 86400_000).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');

  // Transfer form
  const [toFacilityName, setToFacilityName] = useState('');
  const [transferGroup, setTransferGroup] = useState('O+');
  const [transferComp, setTransferComp] = useState('Red Blood Cells');
  const [transferUnits, setTransferUnits] = useState(2);

  const canManage = user && ['blood_bank', 'admin'].includes(user.role);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const invRes = await fetch('/api/inventory');
      const invData = await invRes.json();
      setInventory(invData.inventory || []);

      if (token) {
        const trRes = await fetch('/api/inventory/transfers', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (trRes.ok) {
          const trData = await trRes.json();
          setTransfers(trData.transfers || []);
        }
      }
    } catch {
      setError('Failed to load blood inventory.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup,
          componentType,
          unitsAvailable,
          collectionDate,
          expiryDate,
          notes,
        }),
      });
      setNotes('');
      setFeedback('Inventory batch logged successfully.');
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAdjustUnits = async (id: number, nextUnits: number) => {
    setError(null);
    try {
      await apiFetch(`/api/inventory/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ unitsAvailable: Math.max(0, nextUnits) }),
      });
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteBatch = async (id: number) => {
    setError(null);
    try {
      await apiFetch(`/api/inventory/${id}`, { method: 'DELETE' });
      setFeedback('Batch removed from active inventory.');
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/inventory/transfers', {
        method: 'POST',
        body: JSON.stringify({
          toFacilityName,
          bloodGroup: transferGroup,
          componentType: transferComp,
          units: transferUnits,
        }),
      });
      setToFacilityName('');
      setFeedback('Facility transfer logged and dispatched.');
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const exportCsv = () => {
    const header = 'BatchCode,BloodBank,City,BloodGroup,Component,Units,CollectionDate,ExpiryDate,Status\n';
    const rows = inventory
      .map(
        (i) =>
          `"${i.batchCode}","${i.bloodBankName}","${i.city}","${i.bloodGroup}","${i.componentType}",${i.unitsAvailable},"${i.collectionDate}","${i.expiryDate}","${i.status}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifelink-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = inventory.filter((item) => {
    if (filterGroup !== 'All' && item.bloodGroup !== filterGroup) return false;
    if (filterComp !== 'All' && item.componentType !== filterComp) return false;
    return true;
  });

  const alerts = inventory.filter((i) => i.status === 'low' || i.status === 'expiring_soon' || i.status === 'expired');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">
            Real-Time Blood Component Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Component-level tracking across Whole Blood, Red Blood Cells, Plasma, Platelets, and Cryoprecipitate
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Export Stock Report
        </button>
      </div>

      {alerts.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950">
            <strong>{alerts.length} Stock / Expiry Alert(s):</strong>{' '}
            {alerts
              .slice(0, 4)
              .map((a) => `${a.batchCode} (${a.bloodGroup} ${a.componentType}: ${a.status})`)
              .join(' · ')}
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {canManage ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddBatch}
            className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#172554]">
              Log New Component Batch
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              <select
                value={componentType}
                onChange={(e) => setComponentType(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {BLOOD_COMPONENTS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={unitsAvailable}
                onChange={(e) => setUnitsAvailable(Number(e.target.value))}
                placeholder="Units"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Collection Date</label>
                <input
                  type="date"
                  value={collectionDate}
                  onChange={(e) => setCollectionDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Clinical Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Cold-chain tested"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900"
            >
              <Plus className="h-4 w-4" />
              Add Component Batch
            </button>
          </form>

          <form
            onSubmit={handleTransfer}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#172554]">
              Inter-Facility Unit Transfer
            </h2>
            <input
              type="text"
              required
              value={toFacilityName}
              onChange={(e) => setToFacilityName(e.target.value)}
              placeholder="Receiving Hospital / Blood Bank"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={transferGroup}
                onChange={(e) => setTransferGroup(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold"
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              <select
                value={transferComp}
                onChange={(e) => setTransferComp(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                {BLOOD_COMPONENTS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={transferUnits}
                onChange={(e) => setTransferUnits(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Authorize Transfer
            </button>
          </form>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          Read-only availability ledger. Official blood bank inventory mutations require authorized Blood Bank or Administrator credentials.
        </div>
      )}

      {/* Filter Bar & Inventory Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="All">All Blood Groups</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              value={filterComp}
              onChange={(e) => setFilterComp(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              <option value="All">All Components</option>
              {BLOOD_COMPONENTS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Showing {filtered.length} batches
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Batch ID</th>
                <th className="px-4 py-3 font-semibold">Facility</th>
                <th className="px-4 py-3 font-semibold">Group</th>
                <th className="px-4 py-3 font-semibold">Component</th>
                <th className="px-4 py-3 font-semibold text-right">Units</th>
                <th className="px-4 py-3 font-semibold">Expiry Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {canManage && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    Loading inventory...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    No matching inventory batches found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {item.batchCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{item.bloodBankName}</div>
                      <div className="text-[11px] text-slate-500">{item.city}</div>
                    </td>
                    <td className="px-4 py-3 font-display font-bold text-[#C62828]">
                      {item.bloodGroup}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.componentType}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                      {item.unitsAvailable}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{item.expiryDate}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          item.status === 'available'
                            ? 'text-emerald-700'
                            : item.status === 'low' || item.status === 'expiring_soon'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleAdjustUnits(item.id, item.unitsAvailable + 1)}
                          className="rounded border border-slate-300 px-2 py-0.5 font-mono hover:bg-slate-100"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustUnits(item.id, item.unitsAvailable - 1)}
                          className="rounded border border-slate-300 px-2 py-0.5 font-mono hover:bg-slate-100"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBatch(item.id)}
                          className="inline-flex items-center text-red-700 hover:underline ml-1"
                          title="Remove batch"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {transfers.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-[#172554] mb-3">
            Recent Facility Transfers
          </h3>
          <div className="space-y-2 text-xs">
            {transfers.map((tr) => (
              <div
                key={tr.id}
                className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 last:border-b-0"
              >
                <span>
                  <strong>{tr.fromBankName}</strong> &rarr; <strong>{tr.toFacilityName}</strong> ·{' '}
                  {tr.units}x {tr.bloodGroup} {tr.componentType}
                </span>
                <span className="font-mono font-semibold text-[#172554] capitalize">
                  {tr.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
