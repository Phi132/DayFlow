import { FormEvent, useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { NaviAvatar } from '../common/NaviAvatar';

interface NaviChatPanelProps {
  onCloseMobile?: () => void;
  className?: string;
}

function renderFormattedText(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*.*?\*\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong
                key={pIdx}
                className="font-semibold text-slate-900 dark:text-white"
              >
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export function NaviChatPanel({
  onCloseMobile,
  className = '',
}: NaviChatPanelProps) {
  const [input, setInput] = useState('');
  const chatMessages = useDayFlowStore((s) => s.chatMessages);
  const isNaviThinking = useDayFlowStore((s) => s.isNaviThinking);
  const sendChatMessage = useDayFlowStore((s) => s.sendChatMessage);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages, isNaviThinking]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isNaviThinking) return;
    const msg = input;
    setInput('');
    await sendChatMessage(msg);
  };

  return (
    <aside className={`glass-panel flex flex-col overflow-hidden ${className}`}>
      <div className="flex items-center justify-between border-b border-white/45 px-4 py-3.5 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <NaviAvatar size="sm" thinking={isNaviThinking} />
          <div>
            <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
              Trợ lý Navi
            </h2>
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isNaviThinking
                    ? 'animate-ping bg-teal-500'
                    : 'bg-emerald-500'
                }`}
              />
              {isNaviThinking ? 'Navi đang suy nghĩ...' : 'Sẵn sàng hỗ trợ'}
            </p>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng khung chat"
            className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        <AnimatePresence initial={false}>
          {chatMessages.map((msg) => {
            const isNavi = msg.sender === 'navi';
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className={`flex flex-col ${
                  isNavi ? 'items-start' : 'items-end'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-[16px] px-3.5 py-2.5 text-xs leading-relaxed ${
                    isNavi
                      ? 'glass-ghost rounded-tl-[4px] text-slate-800 dark:text-slate-100'
                      : 'liquid-button rounded-tr-[4px] font-medium'
                  }`}
                >
                  {isNavi ? renderFormattedText(msg.content) : msg.content}
                </div>

                <div className="mt-1 flex items-center gap-2 px-1">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {isNavi ? 'Navi' : 'Bạn'} • {msg.timestamp}
                  </span>
                  {isNavi && msg.actionTaken && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      Đã cập nhật dữ liệu
                    </span>
                  )}
                </div>

                {isNavi && msg.quickActions && msg.quickActions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.quickActions.map((action) => (
                      <button
                        key={action}
                        type="button"
                        disabled={isNaviThinking}
                        onClick={() => void sendChatMessage(action)}
                        className="glass-ghost rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:text-slate-950 disabled:opacity-50 dark:text-slate-200 dark:hover:text-white"
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        <AnimatePresence>
          {isNaviThinking && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="glass-ghost flex items-center gap-2 rounded-[14px] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
            >
              <Sparkles className="h-3.5 w-3.5 animate-spin text-teal-500" />
              <span>Navi đang suy nghĩ...</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-white/45 p-3 dark:border-white/10"
      >
        <div className="glass-input flex items-center gap-2 rounded-[14px] p-1.5 pl-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isNaviThinking}
            placeholder="Nhắn với Navi hoặc nhờ thêm lịch..."
            className="w-full bg-transparent px-1.5 py-1 text-xs text-slate-900 placeholder-slate-500/75 focus:outline-none dark:text-white dark:placeholder-slate-400/70"
          />
          <button
            type="submit"
            disabled={!input.trim() || isNaviThinking}
            aria-label="Gửi tin nhắn"
            className="liquid-button flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
}
