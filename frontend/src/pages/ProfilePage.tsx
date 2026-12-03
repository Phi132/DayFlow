import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Edit3,
  Heart,
  Loader2,
  Palette,
  Plus,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuthStore } from '../store/useAuthStore';
import { useDayFlowStore } from '../store/useDayFlowStore';
import { AiTemplate, CustomCategory } from '../types';
import {
  AI_BLUEPRINT_OPTIONS,
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getBlueprintLabel,
  getUserCategories,
  hexToRgba,
} from '../utils/categoryTheme';
import { CategoryIcon } from '../components/common/CategoryIcon';
import { AuroraBackground } from '../components/common/AuroraBackground';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { ToastBanner } from '../components/common/ToastBanner';
import { FloatingNavi } from '../components/navi/FloatingNavi';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';

const SUGGESTED_INTERESTS = [
  'Gym & Chạy bộ',
  'Yoga & Thiền',
  'Học tiếng Nhật',
  'Học tiếng Anh',
  'Nấu ăn Healthy',
  'Đọc sách',
  'Lập trình',
  'Nhiếp ảnh',
];

const INPUT_CLASS =
  'glass-input w-full rounded-[14px] px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-500/75 dark:text-white dark:placeholder-slate-400/70';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const isLoading = useAuthStore((s) => s.isLoading);
  const showToast = useDayFlowStore((s) => s.showToast);

  const [name, setName] = useState(user?.name || '');
  const [workStart, setWorkStart] = useState(
    user?.preferences?.workStart || '08:30'
  );
  const [workEnd, setWorkEnd] = useState(user?.preferences?.workEnd || '18:00');
  const [interests, setInterests] = useState<string[]>(
    user?.preferences?.interests || []
  );
  const [newInterest, setNewInterest] = useState('');
  const [bio, setBio] = useState(user?.preferences?.bio || '');
  const [categories, setCategories] = useState<CustomCategory[]>(() =>
    getUserCategories(user?.preferences?.categories)
  );

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#10B981');
  const [catIcon, setCatIcon] = useState('Sparkles');
  const [catTemplate, setCatTemplate] = useState<AiTemplate>('checklist');
  const [catCustomPrompt, setCatCustomPrompt] = useState('');

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setWorkStart(user.preferences?.workStart || '08:30');
      setWorkEnd(user.preferences?.workEnd || '18:00');
      setInterests(user.preferences?.interests || []);
      setBio(user.preferences?.bio || '');
      setCategories(getUserCategories(user.preferences?.categories));
    }
  }, [user]);

  const addInterest = (tag: string) => {
    const clean = tag.trim();
    if (!clean || interests.includes(clean)) return;
    setInterests((prev) => [...prev, clean]);
    setNewInterest('');
  };

  const removeInterest = (tag: string) => {
    setInterests((prev) => prev.filter((item) => item !== tag));
  };

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatName('');
    setCatColor('#10B981');
    setCatIcon('Sparkles');
    setCatTemplate('checklist');
    setCatCustomPrompt('');
  };

  const startEditCategory = (cat: CustomCategory) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatColor(cat.color);
    setCatIcon(cat.icon);
    setCatTemplate(cat.aiTemplate || 'checklist');
    setCatCustomPrompt(cat.customPrompt || '');
  };

  const handleSaveCategoryItem = () => {
    const trimmed = catName.trim();
    if (!trimmed) return;

    const payload: Omit<CustomCategory, 'id'> = {
      name: trimmed,
      color: catColor,
      icon: catIcon,
      aiTemplate: catTemplate,
      customPrompt:
        catTemplate === 'custom' ? catCustomPrompt.trim() : undefined,
    };

    if (editingCatId) {
      setCategories((prev) =>
        prev.map((c) => (c.id === editingCatId ? { ...c, ...payload } : c))
      );
      showToast(
        `Đã cập nhật "${trimmed}" (${getBlueprintLabel(catTemplate)}) — bấm Lưu để đồng bộ`
      );
    } else {
      const slug =
        trimmed
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || `cat-${Date.now()}`;

      const uniqueId = categories.some((c) => c.id === slug)
        ? `${slug}-${Date.now().toString().slice(-4)}`
        : slug;

      setCategories((prev) => [...prev, { id: uniqueId, ...payload }]);
      showToast(
        `Đã thêm "${trimmed}" (${getBlueprintLabel(catTemplate)}) — bấm Lưu để đồng bộ`
      );
    }
    resetCategoryForm();
  };

  const handleDeleteCategory = (id: string) => {
    if (categories.length <= 1) {
      showToast('Cần giữ lại ít nhất 1 danh mục.');
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== id));
    if (editingCatId === id) resetCategoryForm();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await updateProfile({
      name: name.trim(),
      preferences: { workStart, workEnd, interests, bio, categories },
    });
    if (ok) {
      showToast('Đã lưu hồ sơ & cấu hình AI Blueprints ✓');
    }
  };

  return (
    <div className="soft-gradient-bg relative min-h-screen text-slate-900 dark:text-slate-100">
      <AuroraBackground />

      <header className="sticky top-0 z-30 transform-gpu border-b border-teal-900/10 bg-[#E2EFEC]/80 shadow-[inset_0_-1px_0_rgba(255,255,255,0.65)] backdrop-blur-2xl dark:border-white/10 dark:bg-black/40 dark:shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="glass-ghost inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại Lịch trình</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-semibold text-slate-600 sm:inline dark:text-slate-400">
              Hồ sơ & AI Blueprints
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 py-8 pb-36 sm:px-6 lg:pb-14">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="space-y-6"
        >
          {/* Profile Hero */}
          <div className="glass-panel flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="flex items-center gap-4">
              <div className="liquid-button flex h-13 w-13 items-center justify-center rounded-[16px] text-lg font-extrabold">
                {(name || user?.email || 'U').charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {name || 'Người dùng DayFlow'}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {user?.email}
                </p>
              </div>
            </div>

            <span className="glass-ghost inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              Dynamic AI Blueprints
            </span>
          </div>

          <form onSubmit={handleSubmit} className="glass-panel space-y-6 p-6">
            {/* 1. CUSTOM CATEGORIES & AI BLUEPRINTS MANAGER */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <Palette className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Quản lý Danh mục & AI Blueprints
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {categories.length} danh mục
                </span>
              </div>

              <div className="mb-4 grid gap-2.5 sm:grid-cols-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    style={{
                      borderLeftWidth: '3.5px',
                      borderLeftColor: cat.color,
                    }}
                    className={`glass-card flex items-center justify-between gap-2 p-3 ${
                      editingCatId === cat.id
                        ? '!border-white/90 shadow-[0_0_16px_rgba(255,255,255,0.4)] dark:!border-white/35'
                        : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        style={{
                          backgroundColor: hexToRgba(cat.color, 0.16),
                          color: cat.color,
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                      >
                        <CategoryIcon iconName={cat.icon} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {cat.name}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] font-medium text-slate-600 dark:text-slate-400">
                          {getBlueprintLabel(cat.aiTemplate)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditCategory(cat)}
                        aria-label={`Sửa ${cat.name}`}
                        className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        aria-label={`Xóa ${cat.name}`}
                        className="glass-ghost flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:border-rose-400/60 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add / Edit Category Glass Sub-panel */}
              <div className="glass-card space-y-4 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {editingCatId ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
                  </span>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={resetCategoryForm}
                      className="text-[11px] font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                    >
                      Hủy sửa
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Tên danh mục (VD: Dự án phụ, Đọc sách, Gia đình...)"
                    className={INPUT_CLASS}
                  />

                  <label className="glass-input flex shrink-0 cursor-pointer items-center gap-2 rounded-[14px] px-3 py-2 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                    <input
                      type="color"
                      value={catColor}
                      onChange={(e) => setCatColor(e.target.value)}
                      className="h-5 w-5 cursor-pointer rounded border-none bg-transparent p-0"
                    />
                    <span>{catColor.toUpperCase()}</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Màu nhanh:
                  </span>
                  {CATEGORY_COLOR_SWATCHES.map((hex) => {
                    const active = catColor.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCatColor(hex)}
                        style={{ backgroundColor: hex }}
                        aria-label={`Chọn màu ${hex}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110 ${
                          active
                            ? 'ring-2 ring-white shadow-[0_0_12px_rgba(255,255,255,0.6)]'
                            : ''
                        }`}
                      >
                        {active && (
                          <Check className="h-3 w-3 stroke-[3] text-white" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Icon:
                  </span>
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const active = catIcon === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCatIcon(opt.id)}
                        title={opt.label}
                        style={
                          active
                            ? {
                                backgroundColor: hexToRgba(catColor, 0.18),
                                color: catColor,
                                borderColor: hexToRgba(catColor, 0.65),
                              }
                            : undefined
                        }
                        className={`flex h-8 w-8 items-center justify-center rounded-[10px] transition-all ${
                          active
                            ? 'scale-105 border'
                            : 'glass-ghost text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        <CategoryIcon iconName={opt.id} className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>

                {/* AI BLUEPRINT LIQUID GLASS RADIO CARDS */}
                <div className="space-y-2.5 pt-1">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    AI Blueprint (Cấu trúc gợi ý AI của Navi)
                  </label>

                  <div
                    role="radiogroup"
                    aria-label="Chọn AI Blueprint"
                    className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {AI_BLUEPRINT_OPTIONS.map((bp) => {
                      const selected = catTemplate === bp.id;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setCatTemplate(bp.id)}
                          className={`flex items-start gap-2.5 rounded-[14px] p-3 text-left transition-all ${
                            selected
                              ? 'liquid-button'
                              : 'glass-ghost text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                          }`}
                        >
                          <span className="text-base leading-none">
                            {bp.emoji}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold leading-tight">
                              {bp.title}
                            </p>
                            <p className="mt-1 text-[10px] leading-snug text-slate-600 dark:text-slate-300">
                              {bp.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence initial={false}>
                    {catTemplate === 'custom' && (
                      <motion.div
                        key="custom-prompt-box"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden pt-1"
                      >
                        <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Lệnh điều khiển Navi (Custom System Prompt)
                        </label>
                        <textarea
                          rows={3}
                          value={catCustomPrompt}
                          onChange={(e) => setCatCustomPrompt(e.target.value)}
                          placeholder="VD: Navi, hãy luôn gợi ý dưới dạng các gạch đầu dòng và viết bằng tiếng Anh..."
                          className={INPUT_CLASS}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!catName.trim()}
                    onClick={handleSaveCategoryItem}
                    className="liquid-button inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {editingCatId ? 'Cập nhật danh mục' : 'Thêm vào danh sách'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <hr className="border-white/45 dark:border-white/10" />

            {/* 2. BASIC INFO */}
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                <User className="h-3.5 w-3.5" />
                Thông tin cơ bản
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tên hiển thị
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nhập tên của bạn"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Email tài khoản
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className={`${INPUT_CLASS} cursor-not-allowed opacity-60`}
                  />
                </div>
              </div>
            </div>

            <hr className="border-white/45 dark:border-white/10" />

            {/* 3. WORKING HOURS */}
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Giờ làm việc tiêu chuẩn
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Bắt đầu làm việc
                  </label>
                  <input
                    type="time"
                    value={workStart}
                    onChange={(e) => setWorkStart(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tan làm
                  </label>
                  <input
                    type="time"
                    value={workEnd}
                    onChange={(e) => setWorkEnd(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            <hr className="border-white/45 dark:border-white/10" />

            {/* 4. INTERESTS */}
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                <Heart className="h-3.5 w-3.5" />
                Sở thích & Mục tiêu
              </h2>

              <div className="mb-3 flex flex-wrap gap-2">
                {interests.map((tag) => (
                  <span
                    key={tag}
                    className="liquid-button inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeInterest(tag)}
                      aria-label={`Xóa ${tag}`}
                      className="rounded-full p-0.5 hover:opacity-70"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newInterest}
                  onChange={(e) => setNewInterest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addInterest(newInterest);
                    }
                  }}
                  placeholder="Thêm sở thích..."
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => addInterest(newInterest)}
                  className="glass-ghost flex shrink-0 items-center gap-1 rounded-[14px] px-4 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
                >
                  <Plus className="h-4 w-4" />
                  Thêm
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTED_INTERESTS.filter((s) => !interests.includes(s)).map(
                  (sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => addInterest(sug)}
                      className="glass-ghost rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                    >
                      + {sug}
                    </button>
                  )
                )}
              </div>
            </div>

            <hr className="border-white/45 dark:border-white/10" />

            {/* 5. BIO */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Giới thiệu ngắn cho Navi
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="VD: Mình làm văn phòng 8h30–18h, muốn giữ nhịp tập 4 buổi/tuần..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="liquid-button inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Lưu tất cả thay đổi</span>
              </button>
            </div>
          </form>
        </motion.div>
      </main>

      <FloatingNavi />
      <MobileBottomNav />
      <ToastBanner />
    </div>
  );
}
