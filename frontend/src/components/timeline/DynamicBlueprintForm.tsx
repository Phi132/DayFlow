import { useState } from 'react';
import {
  Check,
  Clock,
  Dumbbell,
  Flame,
  ListChecks,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  AiTemplate,
  ChecklistItem,
  NaviExpansion,
  PomodoroSegment,
  TaskCategory,
  WorkoutDayPlan,
  WorkoutExercise,
} from '../../types';
import { useDayFlowStore } from '../../store/useDayFlowStore';
import { getBlueprintLabel } from '../../utils/categoryTheme';

interface DynamicBlueprintFormProps {
  blueprintType: AiTemplate;
  value: NaviExpansion | null | undefined;
  onChange: (nextValue: NaviExpansion) => void;
  taskTitle?: string;
  categoryId?: TaskCategory;
  startTime?: string;
  date?: string;
}

const GLASS_FIELD =
  'glass-input w-full rounded-[11px] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70';

const GLASS_TEXTAREA =
  'glass-input w-full rounded-[12px] px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70';

function extractChecklistItems(obj: Record<string, unknown>): ChecklistItem[] {
  if (Array.isArray(obj.items)) {
    return (obj.items as ChecklistItem[]).map((i) => ({
      label: String(i?.label ?? ''),
      checked: Boolean(i?.checked),
    }));
  }
  if (Array.isArray(obj.checklist)) {
    return (obj.checklist as string[]).map((label) => ({
      label: String(label ?? ''),
      checked: false,
    }));
  }
  return [];
}

function extractWorkoutExercises(
  obj: Record<string, unknown>
): WorkoutExercise[] {
  if (Array.isArray(obj.exercises) && obj.exercises.length > 0) {
    return (obj.exercises as WorkoutExercise[]).map((e) => ({
      name: String(e?.name ?? ''),
      sets: Number(e?.sets) || 3,
      reps: String(e?.reps ?? '10–12'),
      rest: String(e?.rest ?? '60s'),
    }));
  }
  if (Array.isArray(obj.weeklyPlan) && obj.weeklyPlan.length > 0) {
    const idx =
      typeof obj.activeDayIndex === 'number' ? obj.activeDayIndex : 0;
    const day =
      (obj.weeklyPlan as WorkoutDayPlan[])[idx] ||
      (obj.weeklyPlan as WorkoutDayPlan[])[0];
    return (day?.exercises || []).map((e) => ({
      name: String(e?.name ?? ''),
      sets: Number(e?.sets) || 3,
      reps: String(e?.reps ?? '10–12'),
      rest: String(e?.rest ?? '60s'),
    }));
  }
  return [];
}

function extractPomodoroText(obj: Record<string, unknown>): string {
  if (typeof obj.content === 'string') return obj.content;
  const blocks =
    (obj.blocks as PomodoroSegment[]) ||
    (obj.segments as PomodoroSegment[]) ||
    [];
  if (Array.isArray(blocks) && blocks.length > 0) {
    return blocks
      .map((b) => `${b.phase} (${b.durationMinutes}p): ${b.description}`)
      .join('\n');
  }
  return '';
}

function parsePomodoroTextToBlocks(text: string): PomodoroSegment[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const m = line.match(/^(.+?)\s*\((\d+)\s*p(?:hút)?\)\s*[:\-–]\s*(.+)$/i);
      if (m) {
        return {
          id: `blk-${idx}`,
          phase: m[1].trim(),
          durationMinutes: Number(m[2]) || 15,
          description: m[3].trim(),
          technique: 'Time-block',
        };
      }
      return {
        id: `blk-${idx}`,
        phase: `Chặng ${idx + 1}`,
        durationMinutes: 25,
        description: line,
        technique: 'Pomodoro',
      };
    });
}

export function DynamicBlueprintForm({
  blueprintType,
  value,
  onChange,
  taskTitle = '',
  categoryId = 'work',
  startTime = '08:00',
  date,
}: DynamicBlueprintFormProps) {
  const previewNaviBlueprint = useDayFlowStore((s) => s.previewNaviBlueprint);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [variantCounter, setVariantCounter] = useState(0);

  const obj = (value && typeof value === 'object' ? value : {}) as Record<
    string,
    unknown
  >;

  const handleAutoFillWithNavi = async () => {
    if (isAutoFilling) return;
    setIsAutoFilling(true);
    try {
      const generated = await previewNaviBlueprint({
        title: taskTitle.trim() || 'Hoạt động mới',
        category: categoryId,
        startTime,
        date,
        variant: variantCounter,
      });
      if (generated) {
        onChange(generated);
        setVariantCounter((c) => c + 1);
      }
    } finally {
      setIsAutoFilling(false);
    }
  };

  return (
    <div className="glass-card space-y-3 p-3.5">
      {/* Header: Blueprint Badge + Glossy On-Demand AI Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="glass-ghost rounded-full px-2.5 py-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-200">
            {getBlueprintLabel(blueprintType)}
          </span>
          <span className="hidden text-[11px] text-slate-500 sm:inline dark:text-slate-400">
            Tự nhập hoặc bỏ trống để AI điền
          </span>
        </div>

        <button
          type="button"
          disabled={isAutoFilling}
          onClick={() => void handleAutoFillWithNavi()}
          className="liquid-button inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAutoFilling ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Sparkles className="h-3 w-3 text-amber-600 dark:text-amber-400" />
          )}
          <span>{isAutoFilling ? 'Navi đang điền...' : '🪄 Nhờ Navi điền giúp'}</span>
        </button>
      </div>

      {isAutoFilling ? (
        <div className="space-y-2 py-2 animate-pulse">
          <div className="h-8 w-full rounded-[11px] bg-white/45 dark:bg-white/10" />
          <div className="h-8 w-5/6 rounded-[11px] bg-white/45 dark:bg-white/10" />
          <div className="h-8 w-4/6 rounded-[11px] bg-white/45 dark:bg-white/10" />
        </div>
      ) : (
        <>
          {blueprintType === 'checklist' && (
            <ChecklistSubForm obj={obj} onChange={onChange} />
          )}

          {blueprintType === 'workout' && (
            <WorkoutSubForm obj={obj} onChange={onChange} />
          )}

          {blueprintType === 'diet' && (
            <DietSubForm obj={obj} onChange={onChange} />
          )}

          {(blueprintType === 'pomodoro' || blueprintType === 'custom') && (
            <TextNoteSubForm
              blueprintType={blueprintType}
              obj={obj}
              onChange={onChange}
            />
          )}
        </>
      )}
    </div>
  );
}

function ChecklistSubForm({
  obj,
  onChange,
}: {
  obj: Record<string, unknown>;
  onChange: (v: NaviExpansion) => void;
}) {
  const items = extractChecklistItems(obj);

  const emit = (nextItems: ChecklistItem[]) => {
    onChange({
      ...obj,
      type: 'checklist',
      title: String(obj.title || obj.mode || 'Smart Checklist'),
      items: nextItems,
      checklist: nextItems.map((i) => i.label),
    });
  };

  const handleAddItem = () => {
    emit([...items, { label: '', checked: false }]);
  };

  const handleUpdateLabel = (idx: number, label: string) => {
    emit(items.map((it, i) => (i === idx ? { ...it, label } : it)));
  };

  const handleToggleCheck = (idx: number) => {
    emit(
      items.map((it, i) => (i === idx ? { ...it, checked: !it.checked } : it))
    );
  };

  const handleRemoveItem = (idx: number) => {
    emit(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <ListChecks className="h-3.5 w-3.5" />
          Danh sách các đầu việc cần làm
        </span>
        <span>{items.length} mục</span>
      </div>

      {items.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-white/60 py-3 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
          Chưa có mục nào. Bấm "+ Thêm mục" hoặc nhờ Navi điền tự động.
        </p>
      ) : (
        <div className="space-y-1.5">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleCheck(idx)}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-all ${
                  item.checked
                    ? 'border border-emerald-400 bg-emerald-500/85 text-white shadow-[0_0_10px_rgba(16,185,129,0.4)]'
                    : 'glass-ghost'
                }`}
              >
                {item.checked && <Check className="h-3 w-3 stroke-[3]" />}
              </button>

              <input
                type="text"
                value={item.label}
                onChange={(e) => handleUpdateLabel(idx, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem();
                  }
                }}
                placeholder={`Công việc #${idx + 1}...`}
                className={GLASS_FIELD}
              />

              <button
                type="button"
                onClick={() => handleRemoveItem(idx)}
                aria-label="Xóa mục"
                className="glass-ghost flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:border-rose-400/60 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={handleAddItem}
        className="glass-ghost inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Thêm mục</span>
      </button>
    </div>
  );
}

function WorkoutSubForm({
  obj,
  onChange,
}: {
  obj: Record<string, unknown>;
  onChange: (v: NaviExpansion) => void;
}) {
  const exercises = extractWorkoutExercises(obj);
  const summary =
    typeof obj.summary === 'string' ? obj.summary : 'Giáo án tập luyện';

  const emit = (nextExercises: WorkoutExercise[], nextSummary = summary) => {
    const updated: Record<string, unknown> = {
      ...obj,
      type: 'workout',
      summary: nextSummary,
      exercises: nextExercises,
    };

    if (Array.isArray(obj.weeklyPlan) && obj.weeklyPlan.length > 0) {
      const activeIdx =
        typeof obj.activeDayIndex === 'number' ? obj.activeDayIndex : 0;
      updated.weeklyPlan = (obj.weeklyPlan as WorkoutDayPlan[]).map((d, i) =>
        i === activeIdx ? { ...d, exercises: nextExercises } : d
      );
    }

    onChange(updated);
  };

  const handleAddExercise = () => {
    emit([...exercises, { name: '', sets: 3, reps: '10–12', rest: '60s' }]);
  };

  const handleUpdateExercise = (
    idx: number,
    patch: Partial<WorkoutExercise>
  ) => {
    emit(exercises.map((ex, i) => (i === idx ? { ...ex, ...patch } : ex)));
  };

  const handleRemoveExercise = (idx: number) => {
    emit(exercises.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <Dumbbell className="h-3.5 w-3.5 text-emerald-500" />
          Bảng bài tập (Tên bài • Sets • Reps)
        </span>
        <span>{exercises.length} bài tập</span>
      </div>

      {exercises.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-white/60 py-3 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
          Chưa có bài tập nào. Bấm "+ Thêm bài tập" hoặc nhờ Navi điền giáo án.
        </p>
      ) : (
        <div className="space-y-1.5">
          <div className="grid grid-cols-12 gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="col-span-6">Tên bài tập</span>
            <span className="col-span-2 text-center">Sets</span>
            <span className="col-span-3 text-center">Reps</span>
            <span className="col-span-1" />
          </div>

          {exercises.map((ex, idx) => (
            <div key={idx} className="grid grid-cols-12 items-center gap-1.5">
              <div className="col-span-6">
                <input
                  type="text"
                  value={ex.name}
                  onChange={(e) =>
                    handleUpdateExercise(idx, { name: e.target.value })
                  }
                  placeholder="VD: Bench Press..."
                  className={GLASS_FIELD}
                />
              </div>
              <div className="col-span-2">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={ex.sets}
                  onChange={(e) =>
                    handleUpdateExercise(idx, {
                      sets: Number(e.target.value) || 1,
                    })
                  }
                  className={`${GLASS_FIELD} text-center tabular-nums`}
                />
              </div>
              <div className="col-span-3">
                <input
                  type="text"
                  value={ex.reps}
                  onChange={(e) =>
                    handleUpdateExercise(idx, { reps: e.target.value })
                  }
                  placeholder="10–12"
                  className={`${GLASS_FIELD} text-center`}
                />
              </div>
              <div className="col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRemoveExercise(idx)}
                  aria-label="Xóa bài tập"
                  className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:border-rose-400/60 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={handleAddExercise}
        className="glass-ghost inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Thêm bài tập</span>
      </button>
    </div>
  );
}

function DietSubForm({
  obj,
  onChange,
}: {
  obj: Record<string, unknown>;
  onChange: (v: NaviExpansion) => void;
}) {
  const mealName = typeof obj.mealName === 'string' ? obj.mealName : '';
  const calories = typeof obj.calories === 'number' ? obj.calories : 450;
  const macros = (obj.macros as {
    protein?: number;
    carbs?: number;
    fat?: number;
  }) || { protein: 30, carbs: 45, fat: 15 };
  const ingredients: string[] = Array.isArray(obj.ingredients)
    ? (obj.ingredients as string[])
    : [];

  const emit = (patch: Record<string, unknown>) => {
    onChange({
      ...obj,
      type: 'diet',
      mealName,
      calories,
      macros,
      ingredients,
      ...patch,
    });
  };

  const handleAddIngredient = () => {
    emit({ ingredients: [...ingredients, ''] });
  };

  const handleUpdateIngredient = (idx: number, val: string) => {
    emit({
      ingredients: ingredients.map((ing, i) => (i === idx ? val : ing)),
    });
  };

  const handleRemoveIngredient = (idx: number) => {
    emit({
      ingredients: ingredients.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-8">
          <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            <Utensils className="h-3 w-3 text-amber-500" />
            Tên món ăn / Thực đơn
          </label>
          <input
            type="text"
            value={mealName}
            onChange={(e) => emit({ mealName: e.target.value })}
            placeholder="VD: Cơm gạo lứt cá hồi áp chảo..."
            className={GLASS_FIELD}
          />
        </div>
        <div className="col-span-4">
          <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            <Flame className="h-3 w-3 text-amber-500" />
            Calories (kcal)
          </label>
          <input
            type="number"
            min={0}
            step={10}
            value={calories}
            onChange={(e) => emit({ calories: Number(e.target.value) || 0 })}
            className={`${GLASS_FIELD} tabular-nums`}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Protein (g)
          </label>
          <input
            type="number"
            min={0}
            value={macros.protein ?? 30}
            onChange={(e) =>
              emit({
                macros: { ...macros, protein: Number(e.target.value) || 0 },
              })
            }
            className={`${GLASS_FIELD} tabular-nums`}
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Carbs (g)
          </label>
          <input
            type="number"
            min={0}
            value={macros.carbs ?? 45}
            onChange={(e) =>
              emit({
                macros: { ...macros, carbs: Number(e.target.value) || 0 },
              })
            }
            className={`${GLASS_FIELD} tabular-nums`}
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Fat (g)
          </label>
          <input
            type="number"
            min={0}
            value={macros.fat ?? 15}
            onChange={(e) =>
              emit({
                macros: { ...macros, fat: Number(e.target.value) || 0 },
              })
            }
            className={`${GLASS_FIELD} tabular-nums`}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
          <span>Nguyên liệu chuẩn bị</span>
          <span>{ingredients.length} món</span>
        </div>

        {ingredients.map((ing, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={ing}
              onChange={(e) => handleUpdateIngredient(idx, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddIngredient();
                }
              }}
              placeholder={`Nguyên liệu #${idx + 1} (VD: 150g ức gà)...`}
              className={GLASS_FIELD}
            />
            <button
              type="button"
              onClick={() => handleRemoveIngredient(idx)}
              aria-label="Xóa nguyên liệu"
              className="glass-ghost flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:border-rose-400/60 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={handleAddIngredient}
          className="glass-ghost inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm nguyên liệu</span>
        </button>
      </div>
    </div>
  );
}

function TextNoteSubForm({
  blueprintType,
  obj,
  onChange,
}: {
  blueprintType: 'pomodoro' | 'custom';
  obj: Record<string, unknown>;
  onChange: (v: NaviExpansion) => void;
}) {
  const textValue =
    blueprintType === 'pomodoro'
      ? extractPomodoroText(obj)
      : typeof obj.content === 'string'
      ? obj.content
      : '';

  const handleTextChange = (nextText: string) => {
    if (blueprintType === 'pomodoro') {
      const blocks = parsePomodoroTextToBlocks(nextText);
      onChange({
        ...obj,
        type: 'pomodoro',
        topic: String(obj.topic || 'Lộ trình Time-blocked'),
        totalMinutes:
          blocks.reduce((sum, b) => sum + b.durationMinutes, 0) || 45,
        blocks,
        segments: blocks,
        content: nextText,
      });
    } else {
      onChange({
        ...obj,
        type: 'custom',
        title: String(obj.title || 'Ghi chú chi tiết'),
        content: nextText,
      });
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
        <Clock className="h-3.5 w-3.5" />
        {blueprintType === 'pomodoro'
          ? 'Lộ trình chia phút (mỗi dòng: Tên chặng (15p): Nội dung)'
          : 'Ghi chú chi tiết / Markdown tự do'}
      </label>
      <textarea
        rows={4}
        value={textValue}
        onChange={(e) => handleTextChange(e.target.value)}
        placeholder={
          blueprintType === 'pomodoro'
            ? 'VD:\nTừ vựng & Kanji (15p): Ôn 15 thẻ Anki\nNgữ pháp (20p): Học 2 cấu trúc mới\nLuyện nghe (10p): Shadowing hội thoại'
            : 'Nhập tự do các gạch đầu dòng, kế hoạch hoặc ghi chú của bạn...'
        }
        className={GLASS_TEXTAREA}
      />
    </div>
  );
}
