import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, Send, ShieldCheck, X, XCircle } from 'lucide-react';
import { answerOfflineHelperQuery, evaluateDonorEligibility } from '../lib/compatibility';

interface OfflineHelperDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface ChatEntry {
  id: number;
  sender: 'user' | 'helper';
  text: string;
}

const QUICK_PROMPTS = [
  'Who can donate to B+?',
  'Can O- donate to AB+?',
  'Bombay Oh rules',
  '90-day donation interval',
  'How does SOS privacy work?',
];

export function OfflineHelperDrawer({ open, onClose }: OfflineHelperDrawerProps) {
  const [tab, setTab] = useState<'eligibility' | 'qa'>('eligibility');
  const [age, setAge] = useState<number>(27);
  const [weightKg, setWeightKg] = useState<number>(62);
  const [lastDonationDate, setLastDonationDate] = useState<string>('');
  const [recentIllness, setRecentIllness] = useState<boolean>(false);

  const [queryInput, setQueryInput] = useState('');
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 1,
      sender: 'helper',
      text: 'Offline Compatibility & Eligibility Helper ready. Everything runs locally using medical compatibility rules—no internet or API keys required.',
    },
  ]);

  const eligibility = useMemo(
    () =>
      evaluateDonorEligibility({
        age,
        weightKg,
        lastDonationDate: lastDonationDate || null,
        recentIllnessOrAntibiotics: recentIllness,
      }),
    [age, weightKg, lastDonationDate, recentIllness],
  );

  if (!open) return null;

  const handleSend = (promptText?: string) => {
    const q = (promptText ?? queryInput).trim();
    if (!q) return;
    const reply = answerOfflineHelperQuery(q);
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: 'user', text: q },
      { id: Date.now() + 1, sender: 'helper', text: reply },
    ]);
    if (!promptText) setQueryInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-label="Offline Compatibility and Eligibility Helper"
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#172554]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Compatibility & Eligibility</h2>
              <p className="text-xs text-slate-500">Offline Deterministic Rule Engine</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close helper drawer"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-6 py-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('eligibility')}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'eligibility' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Eligibility Checker
            </button>
            <button
              type="button"
              onClick={() => setTab('qa')}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'qa' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Compatibility Q&A
            </button>
          </div>
        </div>

        {tab === 'eligibility' ? (
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Age (years)</label>
                <input
                  type="number"
                  min={16}
                  max={80}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-[#172554] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Weight (kg)</label>
                <input
                  type="number"
                  min={30}
                  max={200}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-[#172554] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">Last Whole Blood Donation</label>
                {lastDonationDate && (
                  <button
                    type="button"
                    onClick={() => setLastDonationDate('')}
                    className="text-xs font-medium text-[#172554] hover:underline"
                  >
                    Clear date
                  </button>
                )}
              </div>
              <input
                type="date"
                value={lastDonationDate}
                onChange={(e) => setLastDonationDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={recentIllness}
                onChange={(e) => setRecentIllness(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#C62828]"
              />
              <span>Had fever, surgery, or antibiotics in past 14 days</span>
            </label>

            <div
              className={`rounded-xl border p-4 ${
                eligibility.eligible ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  {eligibility.eligible ? 'Eligible to Donate Now' : 'Waiting Period Active'}
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    eligibility.eligible ? 'text-[#16A34A]' : 'text-[#D97706]'
                  }`}
                >
                  {eligibility.eligible ? 'Cleared' : `Next: ${eligibility.nextEligibleDate}`}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {eligibility.eligible
                  ? 'All baseline screening thresholds pass. Final hemoglobin & blood pressure check occurs at the camp or blood bank.'
                  : `${eligibility.daysRemaining > 0 ? `${eligibility.daysRemaining} days remaining in 90-day recovery window.` : 'Adjust age, weight, or health screening criteria above.'}`}
              </p>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-500">Clinical Screening Checklist</h3>
              {eligibility.checklist.map((item) => (
                <div
                  key={item.label}
                  className="flex items-start gap-2.5 border-b border-slate-100 pb-2.5 last:border-b-0"
                >
                  {item.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C62828]" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-800">{item.label}</div>
                    <div className="text-xs text-slate-500">{item.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-3">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => handleSend(qp)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#172554] hover:text-[#172554]"
                >
                  {qp}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-[#172554] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2 border-t border-slate-200 p-4"
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Ask e.g. Who can donate to A-?"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#172554] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#172554] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-900"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Ask</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
