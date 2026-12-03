import { memo, PointerEvent, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  GripVertical,
  Pencil,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { NaviExpansion, Task } from '../../types';
import { useAuthStore } from '../../store/useAuthStore';
import { hexToRgba, resolveCategoryMeta } from '../../utils/categoryTheme';
import { getEndTime } from '../../utils/dateUtils';
import { CategoryIcon } from '../common/CategoryIcon';
import { NaviExpansionPanel } from './NaviExpansionPanel';

interface TaskCardProps {
  task: Task;
  isCurrent: boolean;
  isRegenerating: boolean;
  isSavingAi: boolean;
  defaultExpanded?: boolean;
  isDragging?: boolean;
  onDragHandlePointerDown?: (e: PointerEvent<HTMLButtonElement>) => void;
  onToggleComplete: (taskId: string, date: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onRegenerate: (taskId: string, date: string) => void;
  onSaveAiDetails: (task: Task, updated: NaviExpansion) => Promise<boolean>;
}

/**
 * Pure Glass TaskCard — Mobile GPU-Optimized & Zero-Color Hover:
 * - Mobile (<640px): Graceful glass degradation (bg-white/80 dark:bg-black/60, NO backdrop-blur)
 *   paired with GPU hardware acceleration (transform-gpu, backface-hidden, will-change-transform).
 * - Desktop (>=640px): Full Liquid Glass (sm:bg-white/40 dark:sm:bg-black/40 sm:backdrop-blur-xl).
 * - Framer Motion uses layout="position" instead of full layout to avoid expensive scale/bbox thrashing.
 * - Wrapped in React.memo to prevent scroll & clock-tick re-renders.
 */
function TaskCardComponent({
  task,
  isCurrent,
  isRegenerating,
  isSavingAi,
  defaultExpanded = false,
  isDragging = false,
  onDragHandlePointerDown,
  onToggleComplete,
  onEdit,
  onDelete,
  onRegenerate,
  onSaveAiDetails,
}: TaskCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const userCategories = useAuthStore((s) => s.user?.preferences?.categories);
  const meta = resolveCategoryMeta(task.category, userCategories);

  const endTime = getEndTime(task.startTime, task.durationMinutes);
  const isHighlightedCurrent = isCurrent && !task.completed;

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{
        opacity: task.completed ? 0.6 : 1,
        y: 0,
      }}
      exit={{ opacity: 0, x: -18 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      style={{
        borderLeftWidth: '3.5px',
        borderLeftColor: meta.color,
      }}
      className={`glass-card relative overflow-hidden backface-hidden transition-transform duration-300 ease-out sm:hover:scale-[1.01] hover:border-white/50 dark:hover:border-white/20 ${
        isDragging
          ? 'ring-2 ring-teal-500/65 shadow-[0_20px_42px_-12px_rgba(15,76,70,0.35)] dark:ring-teal-400/65 dark:shadow-[0_22px_46px_-10px_rgba(0,0,0,0.85)]'
          : isHighlightedCurrent
          ? 'ring-1 ring-teal-400/50 dark:ring-teal-400/40'
          : ''
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className="relative z-10 flex cursor-pointer items-start gap-2.5 p-4 sm:gap-3.5 sm:p-5"
      >
        {/* Dedicated Drag Handle (touch-none prevents accidental scroll hijack on mobile) */}
        {onDragHandlePointerDown && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDragHandlePointerDown(e);
            }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Kéo để sắp xếp lại khung giờ"
            title="Giữ và kéo để đổi vị trí & giờ"
            className="mt-0.5 -ml-1 flex h-6 w-5 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-slate-400 transition-opacity hover:text-teal-700 active:cursor-grabbing dark:text-slate-500 dark:hover:text-teal-300"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
        {/* Vibrant Emerald Completion Checkbox */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete(task.id, task.date);
          }}
          aria-label={
            task.completed ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành'
          }
          className={`mt-0.5 flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full border transition-opacity ${
            task.completed
              ? 'border-emerald-400 bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.45)]'
              : 'border-slate-900/25 bg-white/40 hover:border-teal-500 dark:border-white/25 dark:bg-white/[0.06] dark:hover:border-teal-400'
          }`}
        >
          <AnimatePresence>
            {task.completed && (
              <motion.span
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        {/* High-Contrast Content */}
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            {/* Translucent Category Pill (blur only on >=sm to save mobile GPU) */}
            <span
              style={{
                backgroundColor: hexToRgba(meta.color, 0.16),
                borderColor: hexToRgba(meta.color, 0.35),
                color: meta.color,
              }}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:backdrop-blur-md"
            >
              <CategoryIcon iconName={meta.icon} className="h-3 w-3" />
              {meta.name}
            </span>

            <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
              <Clock className="h-3 w-3 text-teal-600 dark:text-teal-400" />
              {task.startTime} – {endTime}
            </span>

            {task.recurrenceRule === 'weekly' && (
              <span
                title="Lặp lại hàng tuần"
                className="glass-ghost inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-slate-800 dark:text-slate-200"
              >
                <Repeat className="h-2.5 w-2.5 text-teal-600 dark:text-teal-400" />
                Hàng tuần
              </span>
            )}

            {isHighlightedCurrent && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 dark:text-teal-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Đang diễn ra
              </span>
            )}
          </div>

          {/* Crisp Matte Black (Light) & Pure White (Dark) Title */}
          <h3
            className={`font-display text-[15px] font-bold sm:text-base ${
              task.completed
                ? 'text-slate-500 line-through dark:text-slate-400'
                : 'text-slate-950 dark:text-white'
            }`}
          >
            {task.title}
          </h3>

          {task.notes && (
            <p className="mt-0.5 line-clamp-1 text-xs font-medium text-slate-700 dark:text-slate-200">
              {task.notes}
            </p>
          )}

          {/* Action Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
              <Sparkles className="h-3 w-3" />
              {expanded ? 'Thu gọn chi tiết' : 'Xem & chỉnh sửa gợi ý Navi'}
            </span>

            <div
              className="flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={isRegenerating}
                onClick={() => {
                  setExpanded(true);
                  onRegenerate(task.id, task.date);
                }}
                className="glass-ghost inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-900 disabled:opacity-50 dark:text-white"
              >
                <RefreshCw
                  className={`h-3 w-3 text-teal-600 dark:text-teal-400 ${
                    isRegenerating ? 'animate-spin' : ''
                  }`}
                />
                <span>Đổi gợi ý</span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label="Chỉnh sửa"
                className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onDelete(task)}
                aria-label="Xóa"
                className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-700 hover:border-rose-400/60 hover:text-rose-600 dark:text-slate-200 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>

              <motion.span
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ duration: 0.2 }}
                className="flex h-7 w-7 items-center justify-center text-slate-700 dark:text-slate-300"
              >
                <ChevronDown className="h-4 w-4" />
              </motion.span>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Liquid Glass Accordion */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="accordion-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="relative z-10 overflow-hidden border-t border-white/40 dark:border-white/10"
          >
            <div className="bg-white/45 p-4 sm:bg-white/20 sm:backdrop-blur-md dark:bg-black/40 dark:sm:bg-black/25">
              {isRegenerating ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 animate-spin text-teal-500" />
                  <span>Navi đang thiết kế gợi ý mới...</span>
                </div>
              ) : (
                <NaviExpansionPanel
                  expansion={task.naviExpansion}
                  blueprintType={meta.aiTemplate}
                  taskTitle={task.title}
                  categoryId={task.category}
                  startTime={task.startTime}
                  date={task.date}
                  isSaving={isSavingAi}
                  onSaveExpansion={(updated) => onSaveAiDetails(task, updated)}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export const TaskCard = memo(TaskCardComponent);
