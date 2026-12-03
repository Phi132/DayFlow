import { useMemo } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { useAuthStore } from '../../store/useAuthStore';
import { getUserCategories } from '../../utils/categoryTheme';
import { getDayProgressPercent } from '../../utils/dateUtils';

interface DailyStatsCardProps {
  now: Date;
}

export function DailyStatsCard({ now }: DailyStatsCardProps) {
  const tasks = useDayFlowStore((s) => s.tasks);
  const selectedDate = useDayFlowStore((s) => s.selectedDate);
  const userCategories = useAuthStore((s) => s.user?.preferences?.categories);
  const categories = getUserCategories(userCategories);

  const dayTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate),
    [tasks, selectedDate]
  );

  const totalCount = dayTasks.length;
  const completedCount = dayTasks.filter((t) => t.completed).length;
  const completionRate =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const dayProgress = getDayProgressPercent(now);

  const categoryBreakdown = useMemo(() => {
    return categories.map((cat) => {
      const catTasks = dayTasks.filter((t) => t.category === cat.id);
      const done = catTasks.filter((t) => t.completed).length;
      return {
        ...cat,
        total: catTasks.length,
        done,
      };
    });
  }, [dayTasks, categories]);

  return (
    <section className="glass-panel space-y-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
          Tổng quan ngày
        </h2>
        <span className="glass-ghost rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-950 dark:text-white">
          {completedCount}/{totalCount}
        </span>
      </div>

      {/* Liquid Glass Horizontal Progress Bars */}
      <div className="space-y-3">
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Hoàn thành
            </span>
            <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {completionRate}%
            </span>
          </div>
          <div className="liquid-glass-track h-2 w-full overflow-hidden rounded-full p-0">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
              initial={{ width: 0 }}
              animate={{ width: `${completionRate}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
              <Clock className="h-3.5 w-3.5 text-cyan-600 dark:text-teal-400" />
              Tiến độ ngày
            </span>
            <span className="font-bold tabular-nums text-teal-700 dark:text-teal-400">
              {dayProgress}%
            </span>
          </div>
          <div className="liquid-glass-track h-2 w-full overflow-hidden rounded-full p-0">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.5)]"
              initial={{ width: 0 }}
              animate={{ width: `${dayProgress}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            />
          </div>
        </div>
      </div>

      {/* Dynamic Category Breakdown */}
      <div className="space-y-1.5 border-t border-white/45 pt-3 dark:border-white/10">
        {categoryBreakdown.map((cat) => (
          <div
            key={cat.id}
            className="flex items-center justify-between text-xs"
          >
            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-900 dark:text-white">
              <span
                style={{
                  backgroundColor: cat.color,
                  boxShadow: `0 0 8px ${cat.color}66`,
                }}
                className="h-2 w-2 shrink-0 rounded-full"
              />
              <span className="truncate">{cat.name}</span>
            </span>
            <span className="shrink-0 font-bold tabular-nums text-slate-950 dark:text-white">
              {cat.done}
              <span className="font-normal text-slate-700 dark:text-slate-300">
                /{cat.total}
              </span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
