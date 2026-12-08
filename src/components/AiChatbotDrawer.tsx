import React, { useState } from 'react';
import { MessageSquareHeart, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/translations';

interface ChatMsg {
  role: 'user' | 'assistant';
  message: string;
}

const STARTER_PROMPTS = [
  'Which blood banks have O- or A+ available right now?',
  'How do I submit an Emergency SOS blood request?',
  'What are general preparation tips before donating blood?',
];

export const AiChatbotWidget: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { token } = useAuth();
  const { lang } = useI18n();
  const [open, setOpen] = useState(embedded);
  const [sessionId] = useState(() => `ll-chat-${Math.random().toString(36).slice(2, 10)}`);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      message:
        'Hello! I am LifeLink Assistant. I can help you check blood availability, submit or track an Emergency SOS request, find nearby blood banks, and share general donation preparation guidelines. Note: medical eligibility and transfusion decisions are always made by qualified clinical personnel.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    setError(null);
    if (!textToSend) setInput('');
    setMessages((prev) => [...prev, { role: 'user', message: content }]);
    setSending(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: content, sessionId, language: lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant could not respond.');
      }
      setMessages((prev) => [...prev, { role: 'assistant', message: data.reply }]);
    } catch (err: any) {
      setError(err.message || 'Unable to reach LifeLink Assistant.');
    } finally {
      setSending(false);
    }
  };

  const panelBody = (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 bg-[#172554] px-4 py-3 text-white">
        <div>
          <h3 className="text-sm font-bold">LifeLink Assistant</h3>
          <p className="text-[11px] text-slate-200">
            Blood availability, SOS guidance &amp; donation prep
          </p>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-slate-200 hover:bg-white/10 hover:text-white"
            aria-label="Close LifeLink Assistant"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-600">
        Advisory guidance only. Never diagnoses conditions or replaces clinical medical screening.
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#172554] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {m.message}
            </div>
          </div>
        ))}
        {sending && (
          <div className="text-xs text-slate-500">LifeLink Assistant is checking live records...</div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
      </div>

      {messages.length <= 2 && (
        <div className="border-t border-slate-100 px-4 py-2 flex flex-wrap gap-1.5">
          {STARTER_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 text-left"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 border-t border-slate-200 p-3 bg-white"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about blood stock, SOS steps, or camps..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#172554] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="rounded-lg bg-[#C62828] p-2.5 text-white hover:bg-red-800 disabled:opacity-50"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  if (embedded) {
    return <div className="h-[600px]">{panelBody}</div>;
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-slate-900 transition-transform active:scale-95"
        >
          <MessageSquareHeart className="h-4 w-4 text-red-400" />
          <span>LifeLink Assistant</span>
        </button>
      )}
      {open && (
        <div className="fixed bottom-5 right-5 z-40 w-[360px] max-w-[calc(100vw-2rem)] h-[520px] shadow-2xl rounded-xl">
          {panelBody}
        </div>
      )}
    </>
  );
};
