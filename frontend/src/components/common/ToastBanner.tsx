import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';

export function ToastBanner() {
  const toastMessage = useDayFlowStore((s) => s.toastMessage);
  const clearToast = useDayFlowStore((s) => s.clearToast);

  return (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={clearToast}
          className="glass-panel fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 cursor-pointer items-center gap-2 !rounded-full !bg-white/85 px-4 py-2 text-xs font-semibold text-slate-950 backdrop-blur-2xl sm:!bg-white/65 lg:bottom-6 dark:!bg-[#06101B]/88 dark:text-white dark:sm:!bg-black/65"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_8px_rgba(16,185,129,0.5)]">
            <Check className="h-2.5 w-2.5 stroke-[3]" />
          </span>
          <span>{toastMessage}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
