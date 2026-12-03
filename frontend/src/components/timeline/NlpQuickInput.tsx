import { FormEvent, useState } from 'react';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { useDayFlowStore } from '../../store/useDayFlowStore';

const QUICK_EXAMPLES = [
  'Mai 6h chạy bộ, 7h ăn sáng',
  'Hôm nay 12h ăn trưa, 17h30 tập gym',
  '20h30 học tiếng Nhật',
];

export function NlpQuickInput() {
  const [input, setInput] = useState('');
  const submitNlpInput = useDayFlowStore((s) => s.submitNlpInput);
  const isParsingNlp = useDayFlowStore((s) => s.isParsingNlp);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isParsingNlp) return;
    const text = input;
    setInput('');
    await submitNlpInput(text);
  };

  return (
    <div className="glass-panel p-3.5 sm:p-4">
      <form onSubmit={handleSubmit}>
        <div className="glass-input flex items-center gap-2 rounded-2xl p-1.5">
          <Sparkles
            className={`ml-2.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400 ${
              isParsingNlp ? 'animate-spin' : ''
            }`}
          />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isParsingNlp}
            placeholder="Nhờ Navi lên lịch (VD: Mai 6h chạy bộ, 7h ăn sáng)..."
            className="w-full border-none bg-transparent px-2 py-1.5 text-sm font-medium text-slate-950 placeholder-slate-600/80 focus:outline-none dark:text-white dark:placeholder-slate-300/70"
          />
          <button
            type="submit"
            disabled={!input.trim() || isParsingNlp}
            className="liquid-button flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isParsingNlp ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Đang xếp...</span>
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Lên lịch</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          Thử nhanh:
        </span>
        {QUICK_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            disabled={isParsingNlp}
            onClick={() => setInput(example)}
            className="glass-ghost rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-900 hover:text-slate-950 disabled:opacity-50 dark:text-white dark:hover:text-teal-300"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}
