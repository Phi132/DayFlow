import { Task } from '../types';

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return formatDateISO(date);
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getEndTime(startTime: string, durationMinutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

/**
 * Computes a clean, natural start time (HH:MM) when a task is dragged to a new
 * index inside a day's chronologically ordered task list.
 */
export function computeReorderedStartTime(
  orderedTasks: Task[],
  movedIndex: number
): string {
  const dragged = orderedTasks[movedIndex];
  if (!dragged || orderedTasks.length <= 1) {
    return dragged?.startTime || '09:00';
  }

  const roundTo5 = (mins: number) =>
    Math.max(0, Math.min(23 * 60 + 45, Math.round(mins / 5) * 5));

  // Dropped at top of the day
  if (movedIndex === 0) {
    const nextStart = timeToMinutes(orderedTasks[1].startTime);
    const step = Math.min(Math.max(dragged.durationMinutes || 30, 15), 60);
    let candidate = roundTo5(nextStart - step);
    if (candidate >= nextStart) {
      candidate = Math.max(0, nextStart - 5);
    }
    return minutesToTime(candidate);
  }

  // Dropped at bottom of the day
  if (movedIndex === orderedTasks.length - 1) {
    const prev = orderedTasks[movedIndex - 1];
    const prevStart = timeToMinutes(prev.startTime);
    const prevEnd = prevStart + Math.min(Math.max(prev.durationMinutes || 30, 15), 120);
    let candidate = roundTo5(prevEnd);
    if (candidate <= prevStart) {
      candidate = Math.min(23 * 60 + 55, prevStart + 15);
    }
    return minutesToTime(candidate);
  }

  // Dropped between prev and next
  const prev = orderedTasks[movedIndex - 1];
  const next = orderedTasks[movedIndex + 1];
  const prevStart = timeToMinutes(prev.startTime);
  const prevEnd = prevStart + (prev.durationMinutes || 30);
  const nextStart = timeToMinutes(next.startTime);

  if (prevEnd < nextStart) {
    const gap = nextStart - prevEnd;
    if (gap >= (dragged.durationMinutes || 30)) {
      const candidate = roundTo5(prevEnd);
      if (candidate > prevStart && candidate < nextStart) {
        return minutesToTime(candidate);
      }
    }
    const midGap = roundTo5((prevEnd + nextStart) / 2);
    if (midGap > prevStart && midGap < nextStart) {
      return minutesToTime(midGap);
    }
  }

  const midStart = Math.floor((prevStart + nextStart) / 2);
  const roundedMid = roundTo5(midStart);
  if (roundedMid > prevStart && roundedMid < nextStart) {
    return minutesToTime(roundedMid);
  }
  return minutesToTime(Math.max(0, Math.min(23 * 60 + 55, midStart)));
}

export function getDayOfWeekIndexMonFirst(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const jsDay = new Date(y, m - 1, d).getDay(); // 0=Sun, 1=Mon...
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function formatVietnameseDate(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekdays = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  return `${weekdays[date.getDay()]}, ${d} Tháng ${m}, ${y}`;
}

export function getRelativeDateLabel(dateISO: string): string {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const yesterday = addDaysISO(today, -1);
  if (dateISO === today) return 'Hôm nay';
  if (dateISO === tomorrow) return 'Ngày mai';
  if (dateISO === yesterday) return 'Hôm qua';
  const [, m, d] = dateISO.split('-');
  return `${d}/${m}`;
}

export function isTaskCurrentlyActive(task: Task, now: Date): boolean {
  if (task.date !== formatDateISO(now)) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const start = timeToMinutes(task.startTime);
  const end = start + task.durationMinutes;
  return nowMinutes >= start && nowMinutes < end;
}

export function getDayProgressPercent(now: Date): number {
  // Active waking day progress (06:00 -> 23:00) feels more meaningful, with 0-100 clamp
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dayStart = 6 * 60; // 06:00
  const dayEnd = 23 * 60; // 23:00
  if (nowMinutes <= dayStart) return 0;
  if (nowMinutes >= dayEnd) return 100;
  return Math.round(((nowMinutes - dayStart) / (dayEnd - dayStart)) * 100);
}

export function formatClock(now: Date): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

export function getCalendarMatrix(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0);
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // Monday first

  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= lastDay.getDate(); day++) {
    cells.push(formatDateISO(new Date(year, monthIndex, day)));
  }
  return cells;
}
