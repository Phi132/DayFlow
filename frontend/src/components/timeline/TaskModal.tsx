import { FormEvent, useEffect, useState } from 'react';
import { Loader2, Repeat, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  NaviExpansion,
  RecurrenceRule,
  Task,
  TaskCategory,
} from '../../types';
import { useAuthStore } from '../../store/useAuthStore';
import {
  getUserCategories,
  hexToRgba,
  resolveCategoryMeta,
} from '../../utils/categoryTheme';
import { CategoryIcon } from '../common/CategoryIcon';
import { DynamicBlueprintForm } from './DynamicBlueprintForm';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  defaultDate: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    category: TaskCategory;
    notes?: string;
    recurrenceRule: RecurrenceRule;
    aiDetails?: NaviExpansion | null;
  }) => Promise<void> | void;
}

const INPUT_CLASS =
  'glass-input w-full rounded-[14px] px-3.5 py-2 text-sm text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70';

export function TaskModal({
  isOpen,
  editingTask,
  defaultDate,
  isSubmitting = false,
  onClose,
  onSave,
}: TaskModalProps) {
  const userCategories = useAuthStore((s) => s.user?.preferences?.categories);
  const categories = getUserCategories(userCategories);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('08:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [category, setCategory] = useState<TaskCategory>(
    categories[0]?.id || 'work'
  );
  const [notes, setNotes] = useState('');
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [aiDetailsDraft, setAiDetailsDraft] = useState<NaviExpansion | null>(
    null
  );

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      setDate(editingTask.date);
      setStartTime(editingTask.startTime);
      setDurationMinutes(editingTask.durationMinutes);
      setCategory(editingTask.category);
      setNotes(editingTask.notes || '');
      setRepeatWeekly(editingTask.recurrenceRule === 'weekly');
      setAiDetailsDraft(editingTask.naviExpansion || null);
    } else {
      setTitle('');
      setDate(defaultDate);
      setStartTime('08:00');
      setDurationMinutes(45);
      setCategory(categories[0]?.id || 'work');
      setNotes('');
      setRepeatWeekly(false);
      setAiDetailsDraft(null);
    }
  }, [editingTask, defaultDate, isOpen]);

  const activeCategoryMeta = resolveCategoryMeta(category, categories);
  const activeBlueprintType = activeCategoryMeta.aiTemplate || 'checklist';

  const handleCategoryChange = (nextCatId: TaskCategory) => {
    const prevMeta = resolveCategoryMeta(category, categories);
    const nextMeta = resolveCategoryMeta(nextCatId, categories);
    setCategory(nextCatId);

    if (prevMeta.aiTemplate !== nextMeta.aiTemplate && !editingTask) {
      setAiDetailsDraft(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;
    await onSave({
      id: editingTask?.id,
      title,
      date,
      startTime,
      durationMinutes: Number(durationMinutes) || 30,
      category,
      notes,
      recurrenceRule: repeatWeekly ? 'weekly' : 'none',
      aiDetails: aiDetailsDraft,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ willChange: 'opacity' }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/35 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 80 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 260 }}
            dragElastic={{ top: 0.05, bottom: 0.4 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 100 || info.velocity.y > 500) {
                onClose();
              }
            }}
            className="glass-panel relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-[26px] rounded-b-none !bg-white/85 p-6 backdrop-blur-2xl sm:max-w-lg sm:rounded-[24px] sm:!bg-white/75 dark:!bg-[#06101B]/88 dark:sm:!bg-black/75"
          >
            <div className="mb-3 flex justify-center sm:hidden">
              <span className="h-1.5 w-11 rounded-full bg-slate-400/50 dark:bg-white/25" />
            </div>

            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  {editingTask ? 'Chỉnh sửa lịch trình' : 'Thêm lịch trình mới'}
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Chủ động nhập chi tiết hoặc nhờ AI Navi hỗ trợ bất cứ lúc nào
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="glass-ghost flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tên hoạt động
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Tập thể dục, Ăn trưa, Học tiếng Nhật..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Bắt đầu
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Thời lượng (p)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={600}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ngày
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`${INPUT_CLASS} !px-2.5 text-xs`}
                  />
                </div>
              </div>

              {/* Liquid Glass Category Buttons (No solid background fill on hover!) */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Danh mục (Tự động đổi cấu trúc biểu mẫu bên dưới)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryChange(cat.id)}
                        style={
                          active
                            ? {
                                backgroundColor: hexToRgba(cat.color, 0.18),
                                borderColor: hexToRgba(cat.color, 0.65),
                                boxShadow: `inset 0 1px 1px rgba(255,255,255,0.45), 0 0 14px ${hexToRgba(
                                  cat.color,
                                  0.25
                                )}`,
                                color: cat.color,
                              }
                            : undefined
                        }
                        className={`flex items-center gap-2 rounded-[14px] px-3 py-2 text-xs font-semibold transition-all ${
                          active
                            ? 'border backdrop-blur-md'
                            : 'glass-ghost text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                        }`}
                      >
                        <span style={{ color: cat.color }}>
                          <CategoryIcon iconName={cat.icon} className="h-4 w-4" />
                        </span>
                        <span className="truncate">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <DynamicBlueprintForm
                blueprintType={activeBlueprintType}
                value={aiDetailsDraft}
                onChange={setAiDetailsDraft}
                taskTitle={title}
                categoryId={category}
                startTime={startTime}
                date={date}
              />

              <label className="glass-ghost flex cursor-pointer items-start gap-2.5 rounded-[16px] p-3">
                <input
                  type="checkbox"
                  checked={repeatWeekly}
                  onChange={(e) => setRepeatWeekly(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-amber-500"
                />
                <div className="text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                    <Repeat className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    Áp dụng cho các ngày này trong các tuần sau
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-600 dark:text-slate-400">
                    Lặp hàng tuần vô hạn — luôn bảo toàn lịch sử quá khứ khi sửa.
                  </span>
                </div>
              </label>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ghi chú ngắn (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Thêm ghi chú nhanh..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="glass-ghost rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-950 disabled:opacity-45 dark:text-slate-200 dark:hover:text-white"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !title.trim()}
                  className="liquid-button inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {isSubmitting
                      ? 'Đang lưu...'
                      : editingTask
                      ? 'Lưu thay đổi'
                      : 'Thêm lịch trình'}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
