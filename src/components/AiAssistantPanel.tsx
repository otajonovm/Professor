import { useEffect, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { aiKnowledgeBase, suggestedAiQuestions } from '../data/portfolioData';
import { queryLocalKnowledgeBase } from '../utils/portfolioLogic';

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sourceLabel?: string;
  relatedTopics?: string[];
  isError?: boolean;
}

export interface AiAssistantPanelProps {
  compact?: boolean;
  initialTopic?: string;
}

export function AiAssistantPanel({ compact = false, initialTopic = '' }: AiAssistantPanelProps) {
  const [engineMode, setEngineMode] = useState<'kb' | 'gemini'>('kb');
  const [geminiAvailable, setGeminiAvailable] = useState<boolean>(false);
  const [input, setInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [messages, setMessages] = useState<AiMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Assalomu alaykum! Men "Hydro-Geo AI" ilmiy yordamchisiman. Professorning HYDROENGEO DM rahbarligi, 200+ ilmiy maqolalari, 50+ loyihalari, geotermiya va yer osti suvlari tadqiqotlari haqida savol bering.',
      sourceLabel: 'Ilmiy bilimlar bazasi',
      relatedTopics: ['HYDROENGEO DM', 'Gubkin mukofoti', 'Geotermiya', 'PINN AI modeli'],
    },
  ]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setGeminiAvailable(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setGeminiAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: AiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    if (engineMode === 'kb') {
      const localRes = queryLocalKnowledgeBase(trimmed, aiKnowledgeBase);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: localRes.answer,
          sourceLabel: `Bilimlar bazasi · ${localRes.matchedTitle}`,
          relatedTopics: localRes.relatedTopics,
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, topic: initialTopic }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: data?.message || 'Gemini AI serveri bilan bog‘lanishda xatolik yuz berdi.',
            sourceLabel: 'Server xabari',
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'assistant',
            text: data.answer,
            sourceLabel: 'Gemini Jonli AI (gemini-4-hydrogen)',
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Tarmoq xatoligi yuz berdi. Tezkor javob uchun "Bilimlar bazasi" rejimiga o‘ting.',
          sourceLabel: 'Tarmoq xatosi',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col rounded-2xl bg-[#0B1120] border border-slate-800 text-slate-100 overflow-hidden">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-[#0F172A]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
            <Bot className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Hydro-Geo AI Yordamchi</h3>
            <p className="text-xs text-slate-400">
              {engineMode === 'kb'
                ? 'Tezkor ilmiy bilimlar bazasi faol'
                : geminiAvailable
                  ? 'Jonli Gemini AI modeli ulangan'
                  : 'Gemini kaliti serverda sozlanmagan'}
            </p>
          </div>
        </div>

        {/* Engine mode toggle */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => setEngineMode('kb')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              engineMode === 'kb' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Bilimlar bazasi
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('gemini')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              engineMode === 'gemini' ? 'bg-amber-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Gemini AI</span>
          </button>
        </div>
      </div>

      {/* Suggested Prompts */}
      <div className="px-5 py-3 border-b border-slate-800/80 bg-[#090D16]">
        <p className="text-[11px] font-medium text-slate-400 mb-2">Tavsiya etilgan ilmiy savollar:</p>
        <div className="flex flex-wrap gap-1.5">
          {suggestedAiQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askQuestion(q)}
              className="text-left rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/60 hover:text-white transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation feed */}
      <div className={`px-5 py-4 space-y-4 overflow-y-auto ${compact ? 'h-[320px]' : 'h-[360px]'}`}>
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-sky-700 text-white'
                  : m.isError
                    ? 'bg-rose-950/80 border border-rose-700/60 text-rose-100'
                    : 'bg-slate-900 border border-slate-800 text-slate-200'
              }`}
            >
              <p>{m.text}</p>
              {m.sourceLabel && (
                <p className="mt-2 text-[11px] font-mono text-cyan-400">{m.sourceLabel}</p>
              )}
              {m.relatedTopics && m.relatedTopics.length > 0 && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Bog‘liq mavzular: {m.relatedTopics.join(' · ')}
                </p>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs font-mono text-cyan-400">Ilmiy tahlil tayyorlanmoqda...</div>
        )}
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(input);
        }}
        className="flex items-center gap-2 border-t border-slate-800 bg-[#0F172A] px-4 py-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Gidrogeologiya, geotermiya yoki loyihalar haqida yozing..."
          aria-label="AI yordamchiga savol"
          className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={loading || input.trim().length < 2}
          aria-label="Savolni yuborish"
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <Send className="w-4 h-4" />
          <span>Yuborish</span>
        </button>
      </form>
    </div>
  );
}

export interface AiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AiAssistantDrawer({ isOpen, onClose }: AiDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hydro-Geo AI Yordamchi oynasi"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/70"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full bg-[#090D16] border-l border-slate-800 p-5 sm:p-6 overflow-y-auto flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-cyan-400">HYDRO-GEO AI</p>
            <h2 className="font-serif text-2xl font-bold text-white">Ilmiy Muloqot Paneli</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="AI oynasini yopish"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <AiAssistantPanel compact />
      </div>
    </div>
  );
}
