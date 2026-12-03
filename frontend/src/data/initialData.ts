import { ChatMessage, Task, UserProfile } from '../types';
import { addDaysISO, getTodayISO } from '../utils/dateUtils';
import { buildNaviExpansionSync } from '../services/naviService';

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Minh Anh',
  dailyGoalMinutes: 480,
  fitnessLevel: 'Trung cấp',
};

export function createInitialTasks(): Task[] {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);

  const todayBlueprints: Array<{
    id: string;
    title: string;
    startTime: string;
    durationMinutes: number;
    category: Task['category'];
    completed: boolean;
    notes?: string;
    variant: number;
  }> = [
    {
      id: 'init-wakeup',
      title: 'Thức dậy & Khởi động sáng',
      startTime: '06:00',
      durationMinutes: 30,
      category: 'work',
      completed: true,
      notes: 'Uống nước ấm, đón nắng sáng và rà soát mục tiêu ngày mới',
      variant: 0,
    },
    {
      id: 'init-gym',
      title: 'Tập Gym — Giáo án xoay vòng',
      startTime: '06:30',
      durationMinutes: 60,
      category: 'health',
      completed: true,
      notes: 'Tập trung kỹ thuật chuẩn và hít thở đều',
      variant: 0,
    },
    {
      id: 'init-breakfast',
      title: 'Ăn sáng lành mạnh',
      startTime: '07:45',
      durationMinutes: 30,
      category: 'diet',
      completed: true,
      notes: 'Bổ sung protein và tinh bột chậm sau tập',
      variant: 0,
    },
    {
      id: 'init-work',
      title: 'Đi làm & Phiên Deep Work',
      startTime: '09:00',
      durationMinutes: 480,
      category: 'work',
      completed: false,
      notes: 'Ưu tiên hoàn thành 3 đầu việc quan trọng nhất trước 15:00',
      variant: 0,
    },
    {
      id: 'init-dinner',
      title: 'Ăn tối phục hồi năng lượng',
      startTime: '18:30',
      durationMinutes: 45,
      category: 'diet',
      completed: false,
      notes: 'Ăn thanh nhẹ, hạn chế tinh bột xấu buổi tối',
      variant: 0,
    },
    {
      id: 'init-japanese',
      title: 'Học tiếng Nhật (Pomodoro 45p)',
      startTime: '19:15',
      durationMinutes: 60,
      category: 'study',
      completed: false,
      notes: '15p Từ vựng • 20p Ngữ pháp • 10p Luyện nghe',
      variant: 0,
    },
  ];

  const tomorrowBlueprints: Array<{
    id: string;
    title: string;
    startTime: string;
    durationMinutes: number;
    category: Task['category'];
    completed: boolean;
    variant: number;
  }> = [
    {
      id: 'init-tmr-run',
      title: 'Chạy bộ công viên Zone 2',
      startTime: '06:00',
      durationMinutes: 45,
      category: 'health',
      completed: false,
      variant: 1,
    },
    {
      id: 'init-tmr-breakfast',
      title: 'Ăn sáng Yến mạch & Sữa chua Hy Lạp',
      startTime: '07:00',
      durationMinutes: 30,
      category: 'diet',
      completed: false,
      variant: 1,
    },
  ];

  const nowIso = new Date().toISOString();

  const todayTasks: Task[] = todayBlueprints.map((item) => ({
    id: item.id,
    title: item.title,
    date: today,
    startTime: item.startTime,
    durationMinutes: item.durationMinutes,
    category: item.category,
    completed: item.completed,
    notes: item.notes,
    naviVariant: item.variant,
    naviExpansion: buildNaviExpansionSync(
      item.title,
      item.category,
      item.startTime,
      today,
      item.variant
    ),
    createdAt: nowIso,
  }));

  const tomorrowTasks: Task[] = tomorrowBlueprints.map((item) => ({
    id: item.id,
    title: item.title,
    date: tomorrow,
    startTime: item.startTime,
    durationMinutes: item.durationMinutes,
    category: item.category,
    completed: item.completed,
    naviVariant: item.variant,
    naviExpansion: buildNaviExpansionSync(
      item.title,
      item.category,
      item.startTime,
      tomorrow,
      item.variant
    ),
    createdAt: nowIso,
  }));

  return [...todayTasks, ...tomorrowTasks];
}

export function createInitialChatMessages(): ChatMessage[] {
  return [
    {
      id: 'navi-welcome-1',
      sender: 'navi',
      content:
        'Chào bạn! Mình là **Navi** ✨ Mình đã chuẩn bị sẵn lịch trình hôm nay gồm **Thức dậy, Tập Gym, Ăn sáng, Đi làm, Ăn tối & Học tiếng Nhật** kèm giáo án 7 ngày, thực đơn tính calo và lộ trình Pomodoro.\n\nBạn có thể bấm vào bất kỳ thẻ nào để xem chi tiết, hoặc nhắn trực tiếp cho mình để lên lịch nhanh nhé!',
      timestamp: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      quickActions: [
        'Tóm tắt lịch hôm nay',
        'Mai 6h chạy bộ, 7h ăn sáng',
        'Gợi ý thực đơn giàu protein',
      ],
    },
  ];
}
