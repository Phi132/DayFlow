import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Dumbbell,
  Edit3,
  Flame,
  ListChecks,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { LayoutGroup, motion } from 'framer-motion';
import {
  AiTemplate,
  ChecklistItem,
  NaviExpansion,
  PomodoroSegment,
  TaskCategory,
  WorkoutDayPlan,
  WorkoutExercise,
} from '../../types';
import { DynamicBlueprintForm } from './DynamicBlueprintForm';

interface NaviExpansionPanelProps {
  expansion: NaviExpansion;
  blueprintType?: AiTemplate;
  taskTitle?: string;
  categoryId?: TaskCategory;
  startTime?: string;
  date?: string;
  isSaving: boolean;
  onSaveExpansion: (updated: NaviExpansion) => Promise<boolean>;
}

const LIQUID_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

function detectBlueprintKind(data: Record<string, unknown>): AiTemplate {
  if (Array.isArray(data.exercises) || Array.isArray(data.weeklyPlan)) {
    return 'workout';
  }
  if (typeof data.calories === 'number' && Array.isArray(data.ingredients)) {
    return 'diet';
  }
  if (Array.isArray(data.items) || Array.isArray(data.checklist)) {
    return 'checklist';
  }
  if (Array.isArray(data.blocks) || Array.isArray(data.segments)) {
    return 'pomodoro';
  }
  return 'custom';
}

export function NaviExpansionPanel({
  expansion,
  blueprintType,
  taskTitle,
  categoryId,
  startTime,
  date,
  isSaving,
  onSaveExpansion,
}: NaviExpansionPanelProps) {
  const data = (expansion || {}) as Record<string, unknown>;
  const kind = detectBlueprintKind(data);
  const activeEditBlueprint: AiTemplate = blueprintType || kind;

  const [isEditing, setIsEditing] = useState(false);
  const [draftExpansion, setDraftExpansion] = useState<NaviExpansion>(expansion);
  const [selectedWorkoutDay, setSelectedWorkoutDay] = useState(
    typeof data.activeDayIndex === 'number' ? data.activeDayIndex : 0
  );

  useEffect(() => {
    setDraftExpansion(expansion);
    if (typeof data.activeDayIndex === 'number') {
      setSelectedWorkoutDay(data.activeDayIndex);
    }
  }, [expansion]);

  const handleSaveEdit = async () => {
    const ok = await onSaveExpansion(draftExpansion);
    if (ok) {
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card space-y-3 p-3.5"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-950 dark:text-white">
            <Edit3 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            Tùy chỉnh chi tiết lịch trình
          </span>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="glass-ghost flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <DynamicBlueprintForm
          blueprintType={activeEditBlueprint}
          value={draftExpansion}
          onChange={setDraftExpansion}
          taskTitle={taskTitle}
          categoryId={categoryId}
          startTime={startTime}
          date={date}
        />

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setIsEditing(false)}
            className="glass-ghost rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSaveEdit()}
            className="liquid-button inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Lưu & Áp dụng</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDraftExpansion(expansion);
            setIsEditing(true);
          }}
          className="glass-ghost inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
        >
          <Edit3 className="h-3 w-3" />
          <span>Chỉnh sửa</span>
        </button>
      </div>

      {kind === 'workout' && (
        <WorkoutTableRenderer
          data={data}
          selectedDay={selectedWorkoutDay}
          onSelectDay={setSelectedWorkoutDay}
        />
      )}

      {kind === 'diet' && <NutritionCardRenderer data={data} />}

      {kind === 'checklist' && (
        <SmartChecklistRenderer
          data={data}
          isSaving={isSaving}
          onTogglePersist={onSaveExpansion}
        />
      )}

      {kind === 'pomodoro' && <PomodoroTimelineRenderer data={data} />}

      {kind === 'custom' && <CustomMarkdownRenderer data={data} />}

      {typeof data.naviTip === 'string' && data.naviTip.trim() && (
        <NaviTipBox tip={data.naviTip} />
      )}
    </div>
  );
}

function WorkoutTableRenderer({
  data,
  selectedDay,
  onSelectDay,
}: {
  data: Record<string, unknown>;
  selectedDay: number;
  onSelectDay: (idx: number) => void;
}) {
  const weeklyPlan = Array.isArray(data.weeklyPlan)
    ? (data.weeklyPlan as WorkoutDayPlan[])
    : null;
  const activeDay = weeklyPlan
    ? weeklyPlan[selectedDay] || weeklyPlan[0]
    : null;
  const exercises: WorkoutExercise[] =
    Array.isArray(data.exercises) && data.exercises.length > 0 && !weeklyPlan
      ? (data.exercises as WorkoutExercise[])
      : activeDay
      ? activeDay.exercises
      : ((data.exercises as WorkoutExercise[]) || []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
          <Dumbbell className="h-3.5 w-3.5 text-emerald-500" />
          {activeDay
            ? `${activeDay.dayFull}: ${activeDay.focus}`
            : String(data.summary || 'Workout Tracker')}
        </span>
        {typeof data.caloriesBurnEstimate === 'number' && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <Flame className="h-3 w-3" />~{data.caloriesBurnEstimate} kcal
          </span>
        )}
      </div>

      {weeklyPlan && (
        <LayoutGroup>
          <div className="liquid-glass-track grid grid-cols-7 gap-1 rounded-[16px] p-1">
            {weeklyPlan.map((day, idx) => {
              const active = idx === selectedDay;
              return (
                <button
                  key={day.dayLabel}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDay(idx);
                  }}
                  className={`relative rounded-[11px] py-1.5 text-center text-[11px] font-bold transition-opacity focus:outline-none ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-600 opacity-75 hover:opacity-100 dark:text-slate-300'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="workoutDayDroplet"
                      transition={LIQUID_SPRING}
                      className="liquid-glass-pill pointer-events-none absolute inset-0 rounded-[11px]"
                    />
                  )}
                  <span className="relative z-10">{day.dayLabel}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      )}

      <motion.div
        key={selectedDay}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="glass-card overflow-hidden"
      >
        <div className="grid grid-cols-12 border-b border-white/45 bg-white/25 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
          <span className="col-span-6">Bài tập</span>
          <span className="col-span-2 text-center">Sets</span>
          <span className="col-span-2 text-center">Reps</span>
          <span className="col-span-2 text-right">Nghỉ</span>
        </div>
        <div className="divide-y divide-white/35 dark:divide-white/8">
          {exercises.map((ex, idx) => (
            <div
              key={`${ex.name}-${idx}`}
              className="grid grid-cols-12 items-center px-3 py-2 text-xs"
            >
              <span className="col-span-6 pr-2 font-medium text-slate-800 dark:text-slate-200">
                {ex.name}
              </span>
              <span className="col-span-2 text-center font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {ex.sets}
              </span>
              <span className="col-span-2 text-center tabular-nums text-slate-700 dark:text-slate-300">
                {ex.reps}
              </span>
              <span className="col-span-2 text-right tabular-nums text-slate-500 dark:text-slate-400">
                {ex.rest || '60s'}
              </span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

function NutritionCardRenderer({ data }: { data: Record<string, unknown> }) {
  const macros = (data.macros as {
    protein?: number;
    carbs?: number;
    fat?: number;
  }) || { protein: 0, carbs: 0, fat: 0 };
  const ingredients = (data.ingredients as string[]) || [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-950 dark:text-white">
          <Utensils className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{String(data.mealPeriod || 'Thực đơn dinh dưỡng')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/14 px-2.5 py-0.5 text-[11px] font-bold text-teal-700 dark:text-teal-300">
            <Flame className="h-3 w-3" />
            {String(data.calories)} kcal
          </span>
          {typeof data.prepTime === 'string' && (
            <span className="glass-ghost inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-slate-800 dark:text-slate-200">
              <Clock className="h-3 w-3" />
              {data.prepTime}
            </span>
          )}
        </div>
      </div>

      <div className="glass-card p-3.5">
        <h4 className="mb-2.5 text-sm font-bold text-slate-950 dark:text-white">
          {String(data.mealName || 'Bữa ăn Healthy')}
        </h4>

        <div className="mb-3 grid grid-cols-3 gap-2">
          <div className="rounded-[12px] border border-emerald-500/25 bg-emerald-500/10 p-2 text-center backdrop-blur-md">
            <p className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
              Protein
            </p>
            <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
              {macros.protein ?? 0}g
            </p>
          </div>
          <div className="rounded-[12px] border border-cyan-500/25 bg-cyan-500/10 p-2 text-center backdrop-blur-md">
            <p className="text-[10px] font-medium text-cyan-800 dark:text-cyan-300">
              Carbs
            </p>
            <p className="text-xs font-extrabold text-cyan-700 dark:text-cyan-400">
              {macros.carbs ?? 0}g
            </p>
          </div>
          <div className="rounded-[12px] border border-teal-500/25 bg-teal-500/10 p-2 text-center backdrop-blur-md">
            <p className="text-[10px] font-medium text-teal-800 dark:text-teal-300">
              Fat
            </p>
            <p className="text-xs font-extrabold text-teal-700 dark:text-teal-400">
              {macros.fat ?? 0}g
            </p>
          </div>
        </div>

        <ul className="space-y-1.5">
          {ingredients.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-xs text-slate-800 dark:text-slate-200"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SmartChecklistRenderer({
  data,
  isSaving,
  onTogglePersist,
}: {
  data: Record<string, unknown>;
  isSaving: boolean;
  onTogglePersist: (updated: NaviExpansion) => Promise<boolean>;
}) {
  const initialItems: ChecklistItem[] = Array.isArray(data.items)
    ? (data.items as ChecklistItem[])
    : ((data.checklist as string[]) || []).map((label) => ({
        label,
        checked: false,
      }));

  const [localItems, setLocalItems] = useState<ChecklistItem[]>(initialItems);

  useEffect(() => {
    setLocalItems(initialItems);
  }, [data]);

  const completedCount = localItems.filter((i) => i.checked).length;

  const handleToggleItem = async (idx: number) => {
    const next = localItems.map((item, i) =>
      i === idx ? { ...item, checked: !item.checked } : item
    );
    setLocalItems(next);

    await onTogglePersist({
      ...data,
      type: 'checklist',
      items: next,
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
          <ListChecks className="h-3.5 w-3.5 text-sky-500" />
          {String(data.title || data.mode || 'Smart Checklist')}
        </span>
        <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-400">
          {isSaving ? 'Đang lưu...' : `${completedCount}/${localItems.length}`}
        </span>
      </div>

      <div className="space-y-1.5">
        {localItems.map((item, idx) => (
          <button
            key={`${item.label}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleToggleItem(idx);
            }}
            className="glass-ghost flex w-full items-start gap-2.5 rounded-[12px] p-2.5 text-left text-xs"
          >
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                item.checked
                  ? 'border-emerald-400 bg-emerald-500 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                  : 'border-white/60 dark:border-white/25'
              }`}
            >
              {item.checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
            </span>
            <span
              className={
                item.checked
                  ? 'text-slate-400 line-through dark:text-slate-500'
                  : 'text-slate-800 dark:text-slate-200'
              }
            >
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function PomodoroTimelineRenderer({ data }: { data: Record<string, unknown> }) {
  const blocks: PomodoroSegment[] =
    (data.blocks as PomodoroSegment[]) ||
    (data.segments as PomodoroSegment[]) ||
    [];

  const [activeIdx, setActiveIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(
    (blocks[0]?.durationMinutes || 15) * 60
  );
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
    setSecondsLeft((blocks[0]?.durationMinutes || 15) * 60);
    setIsRunning(false);
  }, [data]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const selectBlock = (idx: number) => {
    setActiveIdx(idx);
    setSecondsLeft((blocks[idx]?.durationMinutes || 15) * 60);
    setIsRunning(false);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalMinutes =
    typeof data.totalMinutes === 'number'
      ? data.totalMinutes
      : blocks.reduce((s, b) => s + (b.durationMinutes || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-900 dark:text-white">
          {String(data.topic || 'Lộ trình Time-blocked')}
        </span>
        <span className="glass-ghost rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          {totalMinutes} phút
        </span>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex items-center justify-between px-3.5 py-2.5"
      >
        <div>
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {blocks[activeIdx]?.phase || 'Đang chọn'}
          </p>
          <p className="font-display text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
            {mins}:{secs}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="liquid-button flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold"
          >
            {isRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Dừng
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Chạy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => selectBlock(activeIdx)}
            aria-label="Đặt lại"
            className="glass-ghost flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative space-y-2 pl-4">
        <div className="absolute top-2 bottom-2 left-1.5 w-px bg-white/55 dark:bg-white/12" />
        {blocks.map((blk, idx) => {
          const selected = idx === activeIdx;
          return (
            <button
              key={blk.id || idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                selectBlock(idx);
              }}
              className={`glass-ghost relative w-full rounded-[14px] p-3 text-left ${
                selected
                  ? '!border-white/85 shadow-[0_0_16px_rgba(255,255,255,0.3)] dark:!border-white/30'
                  : ''
              }`}
            >
              <span
                className={`absolute top-4 -left-[13px] h-2 w-2 rounded-full ${
                  selected
                    ? 'bg-teal-500 ring-2 ring-teal-500/30'
                    : 'bg-slate-400/70 dark:bg-slate-600'
                }`}
              />
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-950 dark:text-white">
                  {blk.phase}
                </span>
                <span className="glass-ghost rounded-full px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-200">
                  {blk.durationMinutes}p
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                {blk.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function renderInlineMarkdown(text: string) {
  const tokens = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-slate-900 dark:text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={i} className="italic text-slate-600 dark:text-slate-300">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded bg-white/40 px-1 py-0.5 font-mono text-[11px] text-slate-900 dark:bg-white/10 dark:text-slate-100"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

function CustomMarkdownRenderer({ data }: { data: Record<string, unknown> }) {
  const title = typeof data.title === 'string' ? data.title : undefined;
  const rawContent =
    typeof data.content === 'string'
      ? data.content
      : typeof data.text === 'string'
      ? data.text
      : JSON.stringify(data, null, 2);

  const lines = rawContent.split('\n');

  return (
    <div className="glass-card space-y-2 p-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
      {title && (
        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
          {title}
        </h4>
      )}

      <div className="space-y-1.5">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-1" />;

          if (trimmed.startsWith('### ')) {
            return (
              <h5
                key={idx}
                className="pt-1 text-xs font-extrabold text-slate-900 dark:text-white"
              >
                {renderInlineMarkdown(trimmed.slice(4))}
              </h5>
            );
          }

          if (trimmed.startsWith('## ')) {
            return (
              <h4
                key={idx}
                className="pt-1 text-sm font-extrabold text-slate-900 dark:text-white"
              >
                {renderInlineMarkdown(trimmed.slice(3))}
              </h4>
            );
          }

          if (trimmed.startsWith('> ')) {
            return (
              <blockquote
                key={idx}
                className="border-l-2 border-teal-500 pl-3 text-[11px] text-slate-700 dark:text-slate-300"
              >
                {renderInlineMarkdown(trimmed.slice(2))}
              </blockquote>
            );
          }

          if (/^[-*•]\s+/.test(trimmed)) {
            return (
              <div key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                <span>
                  {renderInlineMarkdown(trimmed.replace(/^[-*•]\s+/, ''))}
                </span>
              </div>
            );
          }

          return <p key={idx}>{renderInlineMarkdown(trimmed)}</p>;
        })}
      </div>
    </div>
  );
}

function NaviTipBox({ tip }: { tip: string }) {
  return (
    <div className="glass-ghost flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-xs text-slate-800 dark:text-slate-200">
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
      <p className="leading-relaxed">
        <strong className="font-semibold text-slate-950 dark:text-white">
          Ghi chú Navi:{' '}
        </strong>
        {tip}
      </p>
    </div>
  );
}
