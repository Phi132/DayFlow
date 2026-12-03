import { Calendar, CalendarRange, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { RecurrenceUpdateType } from '../../types';

interface RecurrenceScopeModalProps {
  isOpen: boolean;
  actionLabel?: string;
  onSelect: (scope: RecurrenceUpdateType) => void;
  onClose: () => void;
}

export function RecurrenceScopeModal({
  isOpen,
  actionLabel = 'thay đổi',
  onSelect,
  onClose,
}: RecurrenceScopeModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="glass-panel relative z-10 w-full max-w-sm !bg-white/85 p-5 backdrop-blur-2xl sm:!bg-white/75 dark:!bg-[#06101B]/88 dark:sm:!bg-black/75"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Áp dụng {actionLabel} này cho?
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Đây là lịch lặp hàng tuần. Lịch sử các tuần trước đó sẽ luôn được bảo toàn nguyên vẹn.
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onSelect('this_event_only')}
                className="glass-ghost flex w-full items-start gap-3 rounded-[16px] p-3 text-left"
              >
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Chỉ sự kiện này
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Các tuần trước và tuần sau vẫn giữ nguyên như cũ.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelect('this_and_future')}
                className="glass-ghost flex w-full items-start gap-3 rounded-[16px] p-3 text-left"
              >
                <CalendarRange className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Sự kiện này và về sau
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Áp dụng từ ngày này trở đi; lịch sử quá khứ được giữ nguyên.
                  </p>
                </div>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
