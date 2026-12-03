import { useEffect, useState } from 'react';
import { useCurrentTime } from '../hooks/useCurrentTime';
import { useDayFlowStore } from '../store/useDayFlowStore';
import { useAuthStore } from '../store/useAuthStore';
import {
  NaviExpansion,
  RecurrenceRule,
  RecurrenceUpdateType,
  Task,
  TaskCategory,
} from '../types';
import { Header } from '../components/layout/Header';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { MiniCalendar } from '../components/sidebar/MiniCalendar';
import { DailyStatsCard } from '../components/sidebar/DailyStatsCard';
import { NlpQuickInput } from '../components/timeline/NlpQuickInput';
import { TimelineList } from '../components/timeline/TimelineList';
import { TaskModal } from '../components/timeline/TaskModal';
import { RecurrenceScopeModal } from '../components/timeline/RecurrenceScopeModal';
import { FloatingNavi } from '../components/navi/FloatingNavi';
import { ToastBanner } from '../components/common/ToastBanner';
import { AuroraBackground } from '../components/common/AuroraBackground';

interface PendingTaskEditPayload {
  id: string;
  occurrenceDate: string;
  updates: {
    title: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    category: TaskCategory;
    notes?: string;
    recurrenceRule: RecurrenceRule;
    aiDetails?: NaviExpansion | null;
  };
}

export function DashboardPage() {
  const now = useCurrentTime(15000);

  const selectedDate = useDayFlowStore((s) => s.selectedDate);
  const isSavingTask = useDayFlowStore((s) => s.isSavingTask);
  const activeMobileTab = useDayFlowStore((s) => s.activeMobileTab);
  const fetchTasks = useDayFlowStore((s) => s.fetchTasks);
  const addTask = useDayFlowStore((s) => s.addTask);
  const updateTask = useDayFlowStore((s) => s.updateTask);
  const fetchProfile = useAuthStore((s) => s.fetchProfile);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [pendingRecurrenceEdit, setPendingRecurrenceEdit] =
    useState<PendingTaskEditPayload | null>(null);

  useEffect(() => {
    void fetchProfile();
    void fetchTasks();
  }, [fetchProfile, fetchTasks]);

  const handleOpenNewTask = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload: {
    id?: string;
    title: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    category: TaskCategory;
    notes?: string;
    recurrenceRule: RecurrenceRule;
    aiDetails?: NaviExpansion | null;
  }) => {
    if (payload.id && editingTask) {
      if (editingTask.recurrenceRule === 'weekly') {
        setPendingRecurrenceEdit({
          id: payload.id,
          occurrenceDate: editingTask.date,
          updates: {
            title: payload.title,
            date: payload.date,
            startTime: payload.startTime,
            durationMinutes: payload.durationMinutes,
            category: payload.category,
            notes: payload.notes,
            recurrenceRule: payload.recurrenceRule,
            aiDetails: payload.aiDetails,
          },
        });
        return;
      }

      await updateTask(
        payload.id,
        {
          title: payload.title,
          date: payload.date,
          startTime: payload.startTime,
          durationMinutes: payload.durationMinutes,
          category: payload.category,
          notes: payload.notes,
          recurrenceRule: payload.recurrenceRule,
          aiDetails: payload.aiDetails,
        },
        { occurrenceDate: editingTask.date }
      );
    } else {
      await addTask(payload);
    }
  };

  const handleConfirmRecurrenceScope = async (scope: RecurrenceUpdateType) => {
    if (!pendingRecurrenceEdit) return;
    const { id, occurrenceDate, updates } = pendingRecurrenceEdit;
    setPendingRecurrenceEdit(null);
    await updateTask(id, updates, { occurrenceDate, updateType: scope });
  };

  return (
    <div className="soft-gradient-bg relative min-h-screen text-slate-950 dark:text-white">
      <AuroraBackground />

      <Header now={now} onOpenNewTask={handleOpenNewTask} />

      <main className="relative z-10 mx-auto max-w-[1400px] px-0 pt-5 pb-32 sm:px-6 lg:px-8 lg:pb-12">
        {/* DESKTOP PROPORTION: Left 25% (col-span-3) | Main Timeline 75% (col-span-9) */}
        <div className="hidden gap-6 lg:grid lg:grid-cols-12 lg:items-start">
          <div className="sticky top-[78px] space-y-5 lg:col-span-3">
            <MiniCalendar />
            <DailyStatsCard now={now} />
          </div>

          <div className="space-y-5 lg:col-span-9">
            <NlpQuickInput />
            <TimelineList
              now={now}
              onEditTask={handleEditTask}
              onOpenNewTask={handleOpenNewTask}
            />
          </div>
        </div>

        {/* MOBILE SINGLE-COLUMN (Breathing mx-4 spacing from screen edges) */}
        <div className="mx-4 space-y-4 sm:mx-0 lg:hidden">
          {activeMobileTab === 'timeline' && (
            <>
              <NlpQuickInput />
              <TimelineList
                now={now}
                onEditTask={handleEditTask}
                onOpenNewTask={handleOpenNewTask}
              />
            </>
          )}

          {activeMobileTab === 'stats' && (
            <div className="space-y-4">
              <MiniCalendar />
              <DailyStatsCard now={now} />
            </div>
          )}
        </div>
      </main>

      <FloatingNavi />
      <MobileBottomNav />

      <TaskModal
        isOpen={modalOpen}
        editingTask={editingTask}
        defaultDate={selectedDate}
        isSubmitting={isSavingTask}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
      />

      <RecurrenceScopeModal
        isOpen={Boolean(pendingRecurrenceEdit)}
        actionLabel="thay đổi"
        onSelect={handleConfirmRecurrenceScope}
        onClose={() => setPendingRecurrenceEdit(null)}
      />

      <ToastBanner />
    </div>
  );
}
