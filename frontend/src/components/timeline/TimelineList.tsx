import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Sparkles,
} from 'lucide-react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  Reorder,
  useDragControls,
} from 'framer-motion';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { NaviExpansion, RecurrenceUpdateType, Task } from '../../types';
import {
  addDaysISO,
  computeReorderedStartTime,
  formatClock,
  formatVietnameseDate,
  getDayOfWeekIndexMonFirst,
  getRelativeDateLabel,
  getTodayISO,
  isTaskCurrentlyActive,
  timeToMinutes,
} from '../../utils/dateUtils';
import { TaskCard } from './TaskCard';
import { TaskSkeletonList } from './TaskSkeleton';
import { RecurrenceScopeModal } from './RecurrenceScopeModal';

interface TimelineListProps {
  now: Date;
  onEditTask: (task: Task) => void;
  onOpenNewTask: () => void;
}

type FilterMode = 'all' | 'pending' | 'done';

const WEEK_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const LIQUID_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

function formatWeekRangeLabel(mondayISO: string, sundayISO: string): string {
  const [, m1, d1] = mondayISO.split('-').map(Number);
  const [, m2, d2] = sundayISO.split('-').map(Number);
  if (m1 === m2) {
    return `Tuần ${d1} – ${d2} Thg ${m1}`;
  }
  return `Tuần ${d1}/${m1} – ${d2}/${m2}`;
}

interface SortableTaskRowProps {
  task: Task;
  taskKey: string;
  isCurrent: boolean;
  isSpotlight: boolean;
  isDragging: boolean;
  isRegenerating: boolean;
  isSavingAi: boolean;
  setRowRef: (el: HTMLDivElement | null) => void;
  onDragStart: (taskKey: string) => void;
  onDragEnd: (taskKey: string) => void;
  onToggleComplete: (taskId: string, date: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onRegenerate: (taskId: string, date: string) => void;
  onSaveAiDetails: (task: Task, updated: NaviExpansion) => Promise<boolean>;
}

function SortableTaskRow({
  task,
  taskKey,
  isCurrent,
  isSpotlight,
  isDragging,
  isRegenerating,
  isSavingAi,
  setRowRef,
  onDragStart,
  onDragEnd,
  onToggleComplete,
  onEdit,
  onDelete,
  onRegenerate,
  onSaveAiDetails,
}: SortableTaskRowProps) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      as="div"
      value={task}
      dragListener={false}
      dragControls={dragControls}
      onDragStart={() => onDragStart(taskKey)}
      onDragEnd={() => onDragEnd(taskKey)}
      whileDrag={{ scale: 1.02, zIndex: 30 }}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      className="relative list-none"
    >
      <div
        ref={setRowRef}
        className={`relative scroll-mt-24 rounded-3xl transition-transform duration-300 ${
          isSpotlight
            ? 'scale-[1.01] ring-2 ring-teal-500/80 dark:ring-teal-400/80'
            : ''
        }`}
      >
        <span
          className={`absolute top-5 -left-[15px] z-10 h-2.5 w-2.5 rounded-full ring-2 ring-white/80 transition-transform sm:-left-[20.5px] dark:ring-black/60 ${
            isDragging
              ? 'scale-125 bg-teal-400 shadow-[0_0_12px_rgba(45,212,191,0.9)]'
              : isCurrent && !task.completed
              ? 'scale-125 bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.85)]'
              : task.completed
              ? 'bg-emerald-500'
              : 'bg-cyan-600/60 dark:bg-teal-400/50'
          }`}
        />

        <TaskCard
          task={task}
          isCurrent={isCurrent}
          isDragging={isDragging}
          isRegenerating={isRegenerating}
          isSavingAi={isSavingAi}
          defaultExpanded={isCurrent}
          onDragHandlePointerDown={(e) => dragControls.start(e)}
          onToggleComplete={onToggleComplete}
          onEdit={onEdit}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
          onSaveAiDetails={onSaveAiDetails}
        />
      </div>
    </Reorder.Item>
  );
}

export function TimelineList({
  now,
  onEditTask,
  onOpenNewTask,
}: TimelineListProps) {
  const instanceId = useId();
  const tasks = useDayFlowStore((s) => s.tasks);
  const selectedDate = useDayFlowStore((s) => s.selectedDate);
  const isFetchingTasks = useDayFlowStore((s) => s.isFetchingTasks);
  const setSelectedDate = useDayFlowStore((s) => s.setSelectedDate);
  const navigateWeek = useDayFlowStore((s) => s.navigateWeek);
  const toggleTaskComplete = useDayFlowStore((s) => s.toggleTaskComplete);
  const reorderTaskTime = useDayFlowStore((s) => s.reorderTaskTime);
  const deleteTask = useDayFlowStore((s) => s.deleteTask);
  const regenerateTaskSuggestion = useDayFlowStore(
    (s) => s.regenerateTaskSuggestion
  );
  const updateTaskAIDetails = useDayFlowStore((s) => s.updateTaskAIDetails);
  const regeneratingTaskId = useDayFlowStore((s) => s.regeneratingTaskId);
  const savingAiTaskId = useDayFlowStore((s) => s.savingAiTaskId);

  const [filter, setFilter] = useState<FilterMode>('all');
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Task | null>(null);
  const [pendingAiSave, setPendingAiSave] = useState<{
    task: Task;
    updated: NaviExpansion;
    resolve: (ok: boolean) => void;
  } | null>(null);
  const [pendingJumpKey, setPendingJumpKey] = useState<string | null>(null);
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);

  const taskNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);

  const todayISO = getTodayISO();

  // Smart Focus Target: 1) Active right now -> 2) Next upcoming today -> 3) First remaining today
  const focusTarget = useMemo(() => {
    const todayPending = tasks.filter(
      (t) => t.date === todayISO && !t.completed
    );
    if (todayPending.length === 0) return null;

    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const activeTask = todayPending.find((t) => isTaskCurrentlyActive(t, now));
    if (activeTask) {
      return {
        task: activeTask,
        key: activeTask.occurrenceKey || `${activeTask.id}::${activeTask.date}`,
        mode: 'active' as const,
        badge: 'Đang diễn ra',
      };
    }

    const upcomingTask = todayPending.find(
      (t) => timeToMinutes(t.startTime) >= nowMinutes
    );
    if (upcomingTask) {
      return {
        task: upcomingTask,
        key:
          upcomingTask.occurrenceKey ||
          `${upcomingTask.id}::${upcomingTask.date}`,
        mode: 'upcoming' as const,
        badge: 'Sắp tới',
      };
    }

    const firstRemaining = todayPending[0];
    return {
      task: firstRemaining,
      key:
        firstRemaining.occurrenceKey ||
        `${firstRemaining.id}::${firstRemaining.date}`,
      mode: 'remaining' as const,
      badge: 'Cần làm hôm nay',
    };
  }, [tasks, todayISO, now]);

  const handleJumpToFocusTask = useCallback(() => {
    if (!focusTarget) return;
    if (selectedDate !== todayISO) {
      setSelectedDate(todayISO);
    }
    if (filter === 'done') {
      setFilter('all');
    }
    setPendingJumpKey(focusTarget.key);
  }, [focusTarget, selectedDate, todayISO, setSelectedDate, filter]);

  useEffect(() => {
    if (!pendingJumpKey || isFetchingTasks) return;

    let cancelled = false;
    let rafId = 0;
    const startedAt = performance.now();

    const tryScroll = () => {
      if (cancelled) return;

      const targetEl = taskNodeRefs.current[pendingJumpKey];
      if (targetEl && targetEl.offsetParent !== null) {
        // Wait 1 extra paint frame after AnimatePresence mount so card geometry is settled
        rafId = window.requestAnimationFrame(() => {
          if (cancelled) return;
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setHighlightedKey(pendingJumpKey);

          if (highlightTimerRef.current) {
            window.clearTimeout(highlightTimerRef.current);
          }
          highlightTimerRef.current = window.setTimeout(() => {
            setHighlightedKey(null);
          }, 1800);

          setPendingJumpKey(null);
        });
        return;
      }

      // Keep waiting while AnimatePresence mode="wait" finishes exiting the previous day (~200ms)
      if (performance.now() - startedAt < 900) {
        rafId = window.requestAnimationFrame(tryScroll);
      } else {
        setPendingJumpKey(null);
      }
    };

    rafId = window.requestAnimationFrame(tryScroll);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [pendingJumpKey, selectedDate, filter, isFetchingTasks, tasks]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const { weekDays, weekRangeLabel } = useMemo(() => {
    const monOffset = getDayOfWeekIndexMonFirst(selectedDate);
    const mondayISO = addDaysISO(selectedDate, -monOffset);
    const sundayISO = addDaysISO(mondayISO, 6);

    const days = Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(mondayISO, i);
      const list = tasks.filter((t) => t.date === iso);
      const total = list.length;
      const done = list.filter((t) => t.completed).length;
      const status: 'none' | 'incomplete' | 'all_done' =
        total === 0 ? 'none' : done === total ? 'all_done' : 'incomplete';

      return {
        iso,
        label: WEEK_LABELS[i],
        dayNum: Number(iso.split('-')[2]),
        status,
        isToday: iso === todayISO,
      };
    });

    return {
      weekDays: days,
      weekRangeLabel: formatWeekRangeLabel(mondayISO, sundayISO),
    };
  }, [selectedDate, tasks, todayISO]);

  const dayTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate),
    [tasks, selectedDate]
  );

  const [orderedTasks, setOrderedTasks] = useState<Task[]>(dayTasks);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const orderedTasksRef = useRef<Task[]>(dayTasks);

  useEffect(() => {
    if (!draggingKey) {
      setOrderedTasks(dayTasks);
      orderedTasksRef.current = dayTasks;
    }
  }, [dayTasks, draggingKey]);

  const handleLiveReorder = useCallback((nextOrder: Task[]) => {
    setOrderedTasks(nextOrder);
    orderedTasksRef.current = nextOrder;
  }, []);

  const handleDragStart = useCallback((taskKey: string) => {
    setDraggingKey(taskKey);
  }, []);

  const handleDragEnd = useCallback(
    (draggedKey: string) => {
      const latestOrder = orderedTasksRef.current;
      const oldIdx = dayTasks.findIndex(
        (t) => (t.occurrenceKey || `${t.id}::${t.date}`) === draggedKey
      );
      const newIdx = latestOrder.findIndex(
        (t) => (t.occurrenceKey || `${t.id}::${t.date}`) === draggedKey
      );

      setDraggingKey(null);

      if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
        const movedTask = latestOrder[newIdx];
        const newStartTime = computeReorderedStartTime(latestOrder, newIdx);
        void reorderTaskTime(movedTask, newStartTime);
      }
    },
    [dayTasks, reorderTaskTime]
  );

  const filteredTasks = useMemo(() => {
    if (filter === 'pending') return dayTasks.filter((t) => !t.completed);
    if (filter === 'done') return dayTasks.filter((t) => t.completed);
    return orderedTasks;
  }, [dayTasks, orderedTasks, filter]);

  const canDragReorder = filter === 'all' && orderedTasks.length > 1;

  const isToday = selectedDate === todayISO;

  const handleToggleComplete = useCallback(
    (taskId: string, date: string) => {
      void toggleTaskComplete(taskId, date);
    },
    [toggleTaskComplete]
  );

  const handleRegenerate = useCallback(
    (taskId: string, date: string) => {
      void regenerateTaskSuggestion(taskId, date);
    },
    [regenerateTaskSuggestion]
  );

  const handleRequestDelete = useCallback(
    (task: Task) => {
      if (task.recurrenceRule === 'weekly') {
        setPendingDeleteTask(task);
      } else {
        void deleteTask(task.id, { occurrenceDate: task.date });
      }
    },
    [deleteTask]
  );

  const handleConfirmDeleteScope = async (scope: RecurrenceUpdateType) => {
    if (!pendingDeleteTask) return;
    const target = pendingDeleteTask;
    setPendingDeleteTask(null);
    await deleteTask(target.id, {
      occurrenceDate: target.date,
      deleteType: scope,
    });
  };

  const handleRequestSaveAi = useCallback(
    (task: Task, updated: NaviExpansion): Promise<boolean> => {
      if (task.recurrenceRule === 'weekly') {
        return new Promise((resolve) => {
          setPendingAiSave({ task, updated, resolve });
        });
      }
      return updateTaskAIDetails(task.id, updated, {
        occurrenceDate: task.date,
      });
    },
    [updateTaskAIDetails]
  );

  const handleConfirmAiScope = async (scope: RecurrenceUpdateType) => {
    if (!pendingAiSave) return;
    const { task, updated, resolve } = pendingAiSave;
    setPendingAiSave(null);
    const ok = await updateTaskAIDetails(task.id, updated, {
      occurrenceDate: task.date,
      updateType: scope,
    });
    resolve(ok);
  };

  return (
    <section className="glass-panel flex flex-col p-4 sm:p-6">
      {/* Week Navigation Bar */}
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFetchingTasks}
            onClick={() => void navigateWeek(-1)}
            aria-label="Tuần trước"
            className="glass-ghost flex h-8 w-8 items-center justify-center rounded-full text-slate-900 hover:text-slate-950 disabled:opacity-45 dark:text-white dark:hover:text-teal-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="min-w-[148px] text-center font-display text-xs font-bold tracking-tight text-slate-950 sm:text-sm dark:text-white">
            {weekRangeLabel}
          </span>

          <button
            type="button"
            disabled={isFetchingTasks}
            onClick={() => void navigateWeek(1)}
            aria-label="Tuần sau"
            className="glass-ghost flex h-8 w-8 items-center justify-center rounded-full text-slate-900 hover:text-slate-950 disabled:opacity-45 dark:text-white dark:hover:text-teal-300"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* LIQUID GLASS WATER-DROPLET 7-DAY SLIDER (T2 -> CN) */}
      <LayoutGroup id={`week-strip-${instanceId}`}>
        <div className="liquid-glass-track relative mb-5 grid grid-cols-7 gap-1 rounded-[22px] p-1.5">
          {weekDays.map((d) => {
            const active = d.iso === selectedDate;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`relative flex flex-col items-center rounded-[16px] py-2 focus:outline-none ${
                  active
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-800 opacity-85 hover:opacity-100 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="activeDayTab"
                    transition={LIQUID_SPRING}
                    style={{ willChange: 'transform' }}
                    className="liquid-glass-pill pointer-events-none absolute inset-0 rounded-[16px]"
                  />
                )}
                <span
                  className={`relative z-10 text-[10px] font-bold ${
                    d.isToday
                      ? 'text-teal-700 dark:text-teal-400'
                      : active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {d.label}
                </span>
                <span className="relative z-10 mt-0.5 text-xs font-bold tabular-nums">
                  {d.dayNum}
                </span>
                <span
                  className={`relative z-10 mt-1 h-1.5 w-1.5 rounded-full ${
                    d.status === 'all_done'
                      ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]'
                      : d.status === 'incomplete'
                      ? 'bg-cyan-500 shadow-[0_0_6px_rgba(6,182,212,0.75)]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Day Header & Liquid Droplet Filter Pills */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="glass-ghost rounded-full px-2.5 py-0.5 text-[11px] font-bold text-slate-900 dark:text-white">
              {getRelativeDateLabel(selectedDate)}
            </span>
            {isToday && (
              <span className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]" />
                {formatClock(now)}
              </span>
            )}
          </div>
          <h2 className="font-display mt-1 text-lg font-extrabold text-slate-950 sm:text-xl dark:text-white">
            {formatVietnameseDate(selectedDate)}
          </h2>
        </div>

        <LayoutGroup id={`filter-strip-${instanceId}`}>
          <div className="liquid-glass-track relative flex items-center rounded-full p-1">
            {(
              [
                { id: 'all', label: `Tất cả (${dayTasks.length})` },
                {
                  id: 'pending',
                  label: `Còn lại (${dayTasks.filter((t) => !t.completed).length})`,
                },
                {
                  id: 'done',
                  label: `Xong (${dayTasks.filter((t) => t.completed).length})`,
                },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`relative rounded-full px-3 py-1 text-xs font-semibold focus:outline-none ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-800 opacity-80 hover:opacity-100 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="activeFilterTab"
                      transition={LIQUID_SPRING}
                      style={{ willChange: 'transform' }}
                      className="liquid-glass-pill pointer-events-none absolute inset-0 rounded-full"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </div>

      {/* Unified Smart Focus / Return-to-Today Pill */}
      {(focusTarget || !isToday) && (
        <button
          type="button"
          onClick={() => {
            if (focusTarget) {
              handleJumpToFocusTask();
            } else {
              setSelectedDate(todayISO);
            }
          }}
          className="group mb-5 flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-teal-700/18 bg-teal-600/[0.08] px-3.5 py-2.5 text-left transition-transform duration-200 ease-out active:scale-[0.99] sm:hover:scale-[1.005] dark:border-teal-400/22 dark:bg-teal-400/[0.08] dark:hover:border-teal-400/40"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {focusTarget?.mode === 'active' && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  !focusTarget || focusTarget.mode === 'active'
                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                    : focusTarget.mode === 'upcoming'
                    ? 'bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.65)]'
                    : 'bg-teal-500'
                }`}
              />
            </span>

            <div className="min-w-0">
              {focusTarget ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-teal-800 dark:text-teal-300">
                    <span>{focusTarget.badge}</span>
                    <span className="opacity-50">•</span>
                    <span className="tabular-nums">
                      {focusTarget.task.startTime}
                    </span>
                  </div>
                  <p className="font-display truncate text-xs font-extrabold text-slate-950 sm:text-sm dark:text-white">
                    {focusTarget.task.title}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                    Hôm nay
                  </div>
                  <p className="font-display truncate text-xs font-extrabold text-slate-950 sm:text-sm dark:text-white">
                    Quay lại lịch trình hôm nay
                  </p>
                </>
              )}
            </div>
          </div>

          <span className="liquid-button inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold">
            <Crosshair className="h-3.5 w-3.5 text-teal-700 dark:text-teal-300" />
            <span>{isToday ? 'Tới ngay' : 'Về hôm nay'}</span>
          </span>
        </button>
      )}

      {/* Smooth Skeleton <-> Task List Transition */}
      <AnimatePresence mode="wait">
        {isFetchingTasks ? (
          <motion.div
            key="timeline-skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <TaskSkeletonList count={4} />
          </motion.div>
        ) : filteredTasks.length === 0 ? (
          <motion.div
            key={`timeline-empty-${selectedDate}-${filter}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/60 bg-white/25 py-14 text-center backdrop-blur-md dark:border-white/15 dark:bg-black/25"
          >
            <div className="glass-ghost mb-3 flex h-11 w-11 items-center justify-center rounded-full text-teal-600 dark:text-teal-400">
              <CalendarDays className="h-5 w-5" />
            </div>
            <p className="font-display text-sm font-bold text-slate-950 dark:text-white">
              {filter === 'all'
                ? 'Chưa có lịch trình nào cho ngày này'
                : 'Không có đầu việc nào trong mục lọc này'}
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-700 dark:text-slate-300">
              Nhập nhanh ở ô phía trên hoặc tạo lịch lặp hàng tuần mới.
            </p>
            <button
              type="button"
              onClick={onOpenNewTask}
              className="liquid-button mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              Tạo lịch trình mới
            </button>
          </motion.div>
        ) : (
          <motion.div
            key={`timeline-list-${selectedDate}-${filter}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative transform-gpu space-y-3.5 pl-4 sm:pl-6"
          >
            <div className="absolute top-3 bottom-3 left-1.5 w-px bg-white/60 sm:left-2 dark:bg-white/15" />

            {canDragReorder ? (
              <Reorder.Group
                as="div"
                axis="y"
                values={orderedTasks}
                onReorder={handleLiveReorder}
                className="space-y-3.5"
              >
                {orderedTasks.map((task) => {
                  const taskKey =
                    task.occurrenceKey || `${task.id}::${task.date}`;
                  const current = isTaskCurrentlyActive(task, now);
                  return (
                    <SortableTaskRow
                      key={taskKey}
                      task={task}
                      taskKey={taskKey}
                      isCurrent={current}
                      isSpotlight={highlightedKey === taskKey}
                      isDragging={draggingKey === taskKey}
                      isRegenerating={regeneratingTaskId === task.id}
                      isSavingAi={savingAiTaskId === task.id}
                      setRowRef={(el) => {
                        taskNodeRefs.current[taskKey] = el;
                      }}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onToggleComplete={handleToggleComplete}
                      onEdit={onEditTask}
                      onDelete={handleRequestDelete}
                      onRegenerate={handleRegenerate}
                      onSaveAiDetails={handleRequestSaveAi}
                    />
                  );
                })}
              </Reorder.Group>
            ) : (
              <AnimatePresence mode="popLayout" initial={false}>
                {filteredTasks.map((task) => {
                  const taskKey =
                    task.occurrenceKey || `${task.id}::${task.date}`;
                  const current = isTaskCurrentlyActive(task, now);
                  const isSpotlight = highlightedKey === taskKey;
                  return (
                    <div
                      key={taskKey}
                      ref={(el) => {
                        taskNodeRefs.current[taskKey] = el;
                      }}
                      className={`relative scroll-mt-24 rounded-3xl transition-transform duration-300 ${
                        isSpotlight
                          ? 'scale-[1.01] ring-2 ring-teal-500/80 dark:ring-teal-400/80'
                          : ''
                      }`}
                    >
                      <span
                        className={`absolute top-5 -left-[15px] z-10 h-2.5 w-2.5 rounded-full ring-2 ring-white/80 transition-transform sm:-left-[20.5px] dark:ring-black/60 ${
                          current && !task.completed
                            ? 'scale-125 bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.85)]'
                            : task.completed
                            ? 'bg-emerald-500'
                            : 'bg-cyan-600/60 dark:bg-teal-400/50'
                        }`}
                      />

                      <TaskCard
                        task={task}
                        isCurrent={current}
                        isRegenerating={regeneratingTaskId === task.id}
                        isSavingAi={savingAiTaskId === task.id}
                        defaultExpanded={current}
                        onToggleComplete={handleToggleComplete}
                        onEdit={onEditTask}
                        onDelete={handleRequestDelete}
                        onRegenerate={handleRegenerate}
                        onSaveAiDetails={handleRequestSaveAi}
                      />
                    </div>
                  );
                })}
              </AnimatePresence>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <RecurrenceScopeModal
        isOpen={Boolean(pendingDeleteTask)}
        actionLabel="xóa"
        onSelect={handleConfirmDeleteScope}
        onClose={() => setPendingDeleteTask(null)}
      />

      <RecurrenceScopeModal
        isOpen={Boolean(pendingAiSave)}
        actionLabel="thay đổi gợi ý"
        onSelect={handleConfirmAiScope}
        onClose={() => {
          pendingAiSave?.resolve(false);
          setPendingAiSave(null);
        }}
      />
    </section>
  );
}
