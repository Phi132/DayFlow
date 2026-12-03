import { useId, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LayoutGroup, motion } from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { getCalendarMatrix, getTodayISO } from '../../utils/dateUtils';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const LIQUID_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

type DayCompletionStatus = 'none' | 'incomplete' | 'all_done';

export function MiniCalendar() {
  const instanceId = useId();
  const selectedDate = useDayFlowStore((s) => s.selectedDate);
  const setSelectedDate = useDayFlowStore((s) => s.setSelectedDate);
  const tasks = useDayFlowStore((s) => s.tasks);

  const todayISO = getTodayISO();
  const [viewYear, setViewYear] = useState(() => Number(selectedDate.split('-')[0]));
  const [viewMonth, setViewMonth] = useState(() => Number(selectedDate.split('-')[1]) - 1);

  const cells = useMemo(
    () => getCalendarMatrix(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const dayStatusMap = useMemo(() => {
    const grouped = new Map<string, { total: number; done: number }>();
    for (const task of tasks) {
      const prev = grouped.get(task.date) || { total: 0, done: 0 };
      prev.total += 1;
      if (task.completed) prev.done += 1;
      grouped.set(task.date, prev);
    }

    const statusMap = new Map<string, DayCompletionStatus>();
    grouped.forEach((counts, dateISO) => {
      if (counts.total === 0) {
        statusMap.set(dateISO, 'none');
      } else if (counts.done === counts.total) {
        statusMap.set(dateISO, 'all_done');
      } else {
        statusMap.set(dateISO, 'incomplete');
      }
    });
    return statusMap;
  }, [tasks]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const [y, m] = todayISO.split('-').map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    setSelectedDate(todayISO);
  };

  return (
    <section className="glass-panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-950 dark:text-white">
          Tháng {viewMonth + 1}, {viewYear}
        </h2>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleJumpToday}
            className="glass-ghost rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-900 hover:text-slate-950 dark:text-white dark:hover:text-teal-300"
          >
            Hôm nay
          </button>
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Tháng trước"
            className="glass-ghost flex h-6 w-6 items-center justify-center rounded-full text-slate-800 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Tháng sau"
            className="glass-ghost flex h-6 w-6 items-center justify-center rounded-full text-slate-800 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mb-1.5 grid grid-cols-7 text-center">
        {WEEKDAYS.map((day) => (
          <span
            key={day}
            className="text-[10px] font-bold text-slate-700 dark:text-slate-300"
          >
            {day}
          </span>
        ))}
      </div>

      <LayoutGroup id={`mini-cal-${instanceId}`}>
        <div className="grid grid-cols-7 gap-0.5">
          {cells.map((dateISO, idx) => {
            if (!dateISO) {
              return <div key={`empty-${idx}`} className="h-8" />;
            }
            const dayNum = Number(dateISO.split('-')[2]);
            const isSelected = dateISO === selectedDate;
            const isToday = dateISO === todayISO;
            const status = dayStatusMap.get(dateISO) || 'none';

            return (
              <button
                key={dateISO}
                type="button"
                onClick={() => setSelectedDate(dateISO)}
                className={`relative flex h-8 flex-col items-center justify-center rounded-full text-xs font-medium transition-opacity focus:outline-none ${
                  isSelected
                    ? 'font-bold text-slate-950 dark:text-white'
                    : isToday
                    ? 'font-bold text-teal-700 ring-1 ring-teal-500/50 dark:text-teal-400'
                    : 'text-slate-900 opacity-85 hover:opacity-100 hover:text-slate-950 hover:shadow-[0_0_12px_rgba(255,255,255,0.28)] dark:text-white/90 dark:hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="miniCalActiveDroplet"
                    transition={LIQUID_SPRING}
                    className="liquid-glass-pill pointer-events-none absolute inset-0 rounded-full"
                  />
                )}

                <span className="relative z-10 tabular-nums">{dayNum}</span>

                {status !== 'none' && (
                  <span
                    title={
                      status === 'all_done'
                        ? 'Đã hoàn thành toàn bộ lịch ngày này'
                        : 'Còn việc chưa hoàn thành'
                    }
                    className={`relative z-10 mt-0.5 h-1.5 w-1.5 rounded-full ${
                      status === 'all_done'
                        ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]'
                        : 'bg-cyan-500 shadow-[0_0_6px_rgba(6,182,212,0.75)]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Smart Dots Legend */}
      <div className="mt-3 flex items-center justify-center gap-4 border-t border-white/45 pt-2.5 text-[10px] font-medium text-slate-800 dark:border-white/10 dark:text-slate-200">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-500" />
          Chưa xong hết
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Hoàn thành 100%
        </span>
      </div>
    </section>
  );
}
