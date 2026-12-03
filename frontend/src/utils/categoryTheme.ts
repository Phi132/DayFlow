import { AiTemplate, CustomCategory } from '../types';

/**
 * Serene Natural Green & Blue Default Categories
 */
export const DEFAULT_CATEGORIES: CustomCategory[] = [
  {
    id: 'work',
    name: 'Công việc',
    color: '#0EA5E9', // Ocean Sky Blue
    icon: 'Briefcase',
    aiTemplate: 'checklist',
  },
  {
    id: 'health',
    name: 'Sức khỏe',
    color: '#10B981', // Vibrant Emerald
    icon: 'Heart',
    aiTemplate: 'workout',
  },
  {
    id: 'diet',
    name: 'Ăn uống',
    color: '#14B8A6', // Serene Teal
    icon: 'Utensils',
    aiTemplate: 'diet',
  },
  {
    id: 'study',
    name: 'Học tập',
    color: '#06B6D4', // Clear Cyan
    icon: 'BookOpen',
    aiTemplate: 'pomodoro',
  },
];

export const AI_BLUEPRINT_OPTIONS: Array<{
  id: AiTemplate;
  emoji: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'checklist',
    emoji: '📋',
    title: 'Smart Checklist',
    subtitle: 'Nhiệm vụ tick chọn lưu trực tiếp DB',
  },
  {
    id: 'workout',
    emoji: '🏋️',
    title: 'Workout Tracker',
    subtitle: 'Bảng Sets / Reps / Rest tập luyện',
  },
  {
    id: 'diet',
    emoji: '🍽️',
    title: 'Nutrition Macros',
    subtitle: 'Thực đơn, Calories & Macros',
  },
  {
    id: 'pomodoro',
    emoji: '⏱️',
    title: 'Time-blocked',
    subtitle: 'Lộ trình chia phút & bộ đếm',
  },
  {
    id: 'custom',
    emoji: '🧠',
    title: 'Custom Prompt',
    subtitle: 'Tự viết lệnh điều khiển Navi',
  },
];

export function getBlueprintLabel(template?: AiTemplate): string {
  const found = AI_BLUEPRINT_OPTIONS.find((b) => b.id === template);
  return found ? `${found.emoji} ${found.title}` : '📋 Smart Checklist';
}

export const CATEGORY_COLOR_SWATCHES = [
  '#10B981', // Emerald
  '#14B8A6', // Teal
  '#06B6D4', // Cyan
  '#0EA5E9', // Sky Blue
  '#3B82F6', // Royal Blue
  '#22C55E', // Fresh Green
  '#84CC16', // Moss Lime
  '#6366F1', // Deep Indigo
  '#F59E0B', // Warm Sun
  '#64748B', // Slate Mist
];

export const CATEGORY_ICON_OPTIONS = [
  { id: 'Briefcase', label: 'Công việc' },
  { id: 'Heart', label: 'Sức khỏe' },
  { id: 'Dumbbell', label: 'Gym' },
  { id: 'Utensils', label: 'Ăn uống' },
  { id: 'BookOpen', label: 'Học tập' },
  { id: 'Code', label: 'Lập trình' },
  { id: 'Coffee', label: 'Thư giãn' },
  { id: 'Music', label: 'Giải trí' },
  { id: 'Target', label: 'Mục tiêu' },
  { id: 'Home', label: 'Gia đình' },
  { id: 'Flame', label: 'Năng lượng' },
  { id: 'Sparkles', label: 'Khác' },
];

export function getUserCategories(
  categories?: CustomCategory[]
): CustomCategory[] {
  if (Array.isArray(categories) && categories.length > 0) {
    return categories.map((c) => ({
      ...c,
      aiTemplate: c.aiTemplate || 'checklist',
    }));
  }
  return DEFAULT_CATEGORIES;
}

export function resolveCategoryMeta(
  categoryId: string,
  userCategories?: CustomCategory[]
): CustomCategory {
  const list = getUserCategories(userCategories);
  const found = list.find((c) => c.id === categoryId);
  if (found) return found;

  const fallback = DEFAULT_CATEGORIES.find((c) => c.id === categoryId);
  if (fallback) return fallback;

  return {
    id: categoryId,
    name: categoryId,
    color: '#14B8A6',
    icon: 'Sparkles',
    aiTemplate: 'checklist',
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(20, 184, 166, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
