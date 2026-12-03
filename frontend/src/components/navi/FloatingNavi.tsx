import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { NaviChatPanel } from './NaviChatPanel';

export function FloatingNavi() {
  const [isOpen, setIsOpen] = useState(false);
  const isNaviThinking = useDayFlowStore((s) => s.isNaviThinking);
  const unreadNaviCount = useDayFlowStore((s) => s.unreadNaviCount);
  const markNaviRead = useDayFlowStore((s) => s.markNaviRead);

  useEffect(() => {
    if (isOpen && unreadNaviCount > 0) {
      markNaviRead();
    }
  }, [isOpen, unreadNaviCount, markNaviRead]);

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="floating-navi-glass-window"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{
              backdropFilter: 'blur(32px) saturate(160%)',
              WebkitBackdropFilter: 'blur(32px) saturate(160%)',
            }}
            className="fixed right-3 bottom-[94px] left-3 z-50 overflow-hidden rounded-3xl border border-teal-900/15 bg-[#EEF6F4]/86 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_20px_48px_-12px_rgba(15,76,70,0.26)] backdrop-blur-2xl sm:left-auto sm:w-[392px] sm:bg-[#F2F8F7]/72 lg:right-6 lg:bottom-[92px] dark:border-white/15 dark:bg-[#06101B]/85 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_24px_52px_-12px_rgba(0,0,0,0.78)] dark:sm:bg-black/60"
          >
            <NaviChatPanel
              onCloseMobile={() => setIsOpen(false)}
              className="h-[66vh] max-h-[560px] min-h-[400px] !rounded-none !border-none !bg-transparent !shadow-none !backdrop-blur-none"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Glossy Liquid Glass FAB */}
      <div className="fixed right-4 bottom-[94px] z-50 lg:right-6 lg:bottom-6">
        {!isOpen && (
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.2, 1], opacity: [0.4, 0.1, 0.4] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-0 rounded-full bg-teal-400/35 blur-md dark:bg-teal-400/25"
          />
        )}

        <motion.button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? 'Đóng trợ lý Navi' : 'Mở trợ lý Navi'}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.92 }}
          animate={
            !isOpen && unreadNaviCount > 0
              ? { y: [0, -6, 0, -3, 0] }
              : { y: 0 }
          }
          transition={
            !isOpen && unreadNaviCount > 0
              ? { duration: 1.2, repeat: Infinity, repeatDelay: 3.5 }
              : { type: 'spring', stiffness: 400, damping: 26 }
          }
          className="liquid-button relative flex h-13 w-13 items-center justify-center rounded-full"
        >
          <AnimatePresence mode="wait" initial={false}>
            {isOpen ? (
              <motion.span
                key="icon-close"
                initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.16 }}
              >
                <X className="h-5 w-5" />
              </motion.span>
            ) : (
              <motion.span
                key="icon-navi"
                initial={{ rotate: 90, scale: 0.6, opacity: 0 }}
                animate={{
                  rotate: isNaviThinking ? 360 : [0, 6, -6, 0],
                  scale: 1,
                  opacity: 1,
                }}
                exit={{ rotate: -90, scale: 0.6, opacity: 0 }}
                transition={
                  isNaviThinking
                    ? { duration: 1.2, repeat: Infinity, ease: 'linear' }
                    : { duration: 5, repeat: Infinity, ease: 'easeInOut' }
                }
              >
                <Sparkles className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              </motion.span>
            )}
          </AnimatePresence>

          {!isOpen && unreadNaviCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white shadow-[0_0_8px_rgba(16,185,129,0.65)]">
              {unreadNaviCount > 9 ? '9+' : unreadNaviCount}
            </span>
          )}
        </motion.button>
      </div>
    </>
  );
}
