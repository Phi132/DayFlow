import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';
import {
  ChatMessage,
  NaviExpansion,
  RecurrenceRule,
  RecurrenceUpdateType,
  Task,
  TaskCategory,
  ThemeMode,
} from '../types';
import { createInitialChatMessages } from '../data/initialData';
import { api } from '../services/api';
import { addDaysISO, getTodayISO, timeToMinutes } from '../utils/dateUtils';
import { useAuthStore } from './useAuthStore';

interface DayFlowState {
  tasks: Task[];
  selectedDate: string;
  loadedRange: { from: string; to: string } | null;
  theme: ThemeMode;
  chatMessages: ChatMessage[];
  unreadNaviCount: number;
  isFetchingTasks: boolean;
  isSavingTask: boolean;
  isNaviThinking: boolean;
  isParsingNlp: boolean;
  regeneratingTaskId: string | null;
  savingAiTaskId: string | null;
  toastMessage: string | null;
  activeMobileTab: 'timeline' | 'stats';

  // UI Actions
  setSelectedDate: (dateISO: string) => void;
  setActiveMobileTab: (tab: 'timeline' | 'stats') => void;
  navigateWeek: (deltaWeeks: number) => Promise<void>;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
  clearSessionData: () => void;
  markNaviRead: () => void;

  // Backend API Task CRUD
  fetchTasks: (anchorDateISO?: string) => Promise<void>;
  addTask: (payload: {
    title: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    category: TaskCategory;
    notes?: string;
    recurrenceRule?: RecurrenceRule;
    aiDetails?: NaviExpansion | null;
  }) => Promise<boolean>;
  updateTask: (
    id: string,
    updates: Partial<
      Pick<
        Task,
        | 'title'
        | 'date'
        | 'startTime'
        | 'durationMinutes'
        | 'category'
        | 'notes'
        | 'recurrenceRule'
      >
    > & { aiDetails?: NaviExpansion | null },
    options?: {
      occurrenceDate?: string;
      updateType?: RecurrenceUpdateType;
    }
  ) => Promise<boolean>;
  previewNaviBlueprint: (payload: {
    title: string;
    category: TaskCategory;
    startTime?: string;
    date?: string;
    variant?: number;
  }) => Promise<NaviExpansion | null>;
  updateTaskAIDetails: (
    taskId: string,
    aiDetails: NaviExpansion,
    options?: {
      occurrenceDate?: string;
      updateType?: RecurrenceUpdateType;
    }
  ) => Promise<boolean>;
  deleteTask: (
    id: string,
    options?: {
      occurrenceDate?: string;
      deleteType?: RecurrenceUpdateType;
    }
  ) => Promise<void>;
  toggleTaskComplete: (id: string, occurrenceDate: string) => Promise<void>;
  reorderTaskTime: (task: Task, newStartTime: string) => Promise<void>;

  // Backend API Navi AI
  submitNlpInput: (rawInput: string) => Promise<void>;
  regenerateTaskSuggestion: (
    taskId: string,
    occurrenceDate: string
  ) => Promise<void>;
  sendChatMessage: (content: string) => Promise<void>;
}

function sortTasksByTime(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

function getApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { error?: string } | undefined)?.error;
    if (msg) return msg;
  }
  return fallback;
}

export const useDayFlowStore = create<DayFlowState>()(
  persist(
    (set, get) => ({
      tasks: [],
      selectedDate: getTodayISO(),
      loadedRange: null,
      theme: 'dark',
      chatMessages: createInitialChatMessages(),
      unreadNaviCount: 0,
      isFetchingTasks: false,
      isSavingTask: false,
      isNaviThinking: false,
      isParsingNlp: false,
      regeneratingTaskId: null,
      savingAiTaskId: null,
      toastMessage: null,
      activeMobileTab: 'timeline',

      setSelectedDate: (dateISO) => {
        set({ selectedDate: dateISO });
        const range = get().loadedRange;
        if (!range || dateISO < range.from || dateISO > range.to) {
          void get().fetchTasks(dateISO);
        }
      },

      setActiveMobileTab: (tab) => set({ activeMobileTab: tab }),

      navigateWeek: async (deltaWeeks) => {
        const nextDate = addDaysISO(get().selectedDate, deltaWeeks * 7);
        set({ selectedDate: nextDate });
        await get().fetchTasks(nextDate);
      },

      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === 'light' ? 'dark' : 'light',
        })),

      setTheme: (theme) => set({ theme }),

      showToast: (msg) => {
        set({ toastMessage: msg });
        setTimeout(() => {
          if (get().toastMessage === msg) {
            set({ toastMessage: null });
          }
        }, 3200);
      },

      clearToast: () => set({ toastMessage: null }),

      markNaviRead: () => set({ unreadNaviCount: 0 }),

      clearSessionData: () =>
        set({
          tasks: [],
          selectedDate: getTodayISO(),
          loadedRange: null,
          chatMessages: createInitialChatMessages(),
          unreadNaviCount: 0,
        }),

      fetchTasks: async (anchorDateISO) => {
        const anchor = anchorDateISO || get().selectedDate || getTodayISO();
        const from = addDaysISO(anchor, -21);
        const to = addDaysISO(anchor, 35);

        set({ isFetchingTasks: true });
        try {
          const { data } = await api.get<{
            tasks: Task[];
            range: { from: string; to: string };
          }>('/tasks', { params: { from, to } });

          set({
            tasks: sortTasksByTime(data.tasks || []),
            loadedRange: data.range || { from, to },
          });
        } catch (err) {
          get().showToast(
            getApiError(err, 'Không thể tải lịch trình từ server.')
          );
        } finally {
          set({ isFetchingTasks: false });
        }
      },

      addTask: async (payload) => {
        set({ isSavingTask: true, isNaviThinking: true });
        try {
          await api.post<{ task: Task }>('/tasks', payload);
          set({ selectedDate: payload.date });
          await get().fetchTasks(payload.date);
          get().showToast(
            payload.recurrenceRule === 'weekly'
              ? `Đã tạo chuỗi lặp hàng tuần "${payload.title}"`
              : `Đã thêm "${payload.title}"`
          );
          return true;
        } catch (err) {
          get().showToast(getApiError(err, 'Không thể thêm lịch trình.'));
          return false;
        } finally {
          set({ isSavingTask: false, isNaviThinking: false });
        }
      },

      updateTask: async (id, updates, options) => {
        set({ isSavingTask: true });
        try {
          await api.put<{ task: Task }>(`/tasks/${id}`, {
            ...updates,
            occurrenceDate: options?.occurrenceDate,
            updateType: options?.updateType,
          });
          await get().fetchTasks(
            updates.date || options?.occurrenceDate || get().selectedDate
          );
          const msg =
            options?.updateType === 'this_and_future'
              ? 'Đã cập nhật cho sự kiện này & các tuần sau (giữ nguyên quá khứ)'
              : options?.updateType === 'this_event_only'
              ? 'Đã cập nhật riêng sự kiện này'
              : 'Đã cập nhật lịch trình';
          get().showToast(msg);
          return true;
        } catch (err) {
          get().showToast(getApiError(err, 'Không thể cập nhật lịch trình.'));
          return false;
        } finally {
          set({ isSavingTask: false });
        }
      },

      updateTaskAIDetails: async (taskId, aiDetails, options) => {
        set({ savingAiTaskId: taskId });
        try {
          await api.patch<{ task: Task }>(`/tasks/${taskId}/ai-details`, {
            aiDetails,
            occurrenceDate: options?.occurrenceDate,
            updateType: options?.updateType,
          });
          await get().fetchTasks(options?.occurrenceDate || get().selectedDate);
          get().showToast('Đã lưu & áp dụng chi tiết ✓');
          return true;
        } catch (err) {
          get().showToast(getApiError(err, 'Không thể lưu chỉnh sửa chi tiết.'));
          return false;
        } finally {
          set({ savingAiTaskId: null });
        }
      },

      previewNaviBlueprint: async (payload) => {
        set({ isNaviThinking: true });
        try {
          const { data } = await api.post<{ aiDetails: NaviExpansion }>(
            '/navi/generate-preview',
            payload
          );
          get().showToast('Navi đã điền sẵn gợi ý vào biểu mẫu ✨');
          return data.aiDetails;
        } catch (err) {
          get().showToast(
            getApiError(err, 'Navi chưa thể điền gợi ý lúc này.')
          );
          return null;
        } finally {
          set({ isNaviThinking: false });
        }
      },

      deleteTask: async (id, options) => {
        try {
          await api.delete(`/tasks/${id}`, {
            params: {
              occurrenceDate: options?.occurrenceDate,
              deleteType: options?.deleteType,
            },
          });
          await get().fetchTasks(options?.occurrenceDate || get().selectedDate);
          get().showToast(
            options?.deleteType === 'this_and_future'
              ? 'Đã xóa từ ngày này về sau (giữ nguyên quá khứ)'
              : 'Đã xóa sự kiện'
          );
        } catch (err) {
          get().showToast(getApiError(err, 'Không thể xóa thẻ lịch trình.'));
        }
      },

      toggleTaskComplete: async (id, occurrenceDate) => {
        const previous = get().tasks;
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === id && t.date === occurrenceDate
              ? { ...t, completed: !t.completed }
              : t
          ),
        }));

        try {
          await api.patch<{ completed: boolean }>(`/tasks/${id}/toggle`, {
            occurrenceDate,
          });
        } catch (err) {
          set({ tasks: previous });
          get().showToast(getApiError(err, 'Không thể cập nhật trạng thái.'));
        }
      },

      reorderTaskTime: async (task, newStartTime) => {
        const previous = get().tasks;
        const targetKey = task.occurrenceKey || `${task.id}::${task.date}`;

        // Optimistic update: zero skeleton flash, instant chronological placement
        set({
          tasks: sortTasksByTime(
            previous.map((t) => {
              const key = t.occurrenceKey || `${t.id}::${t.date}`;
              return key === targetKey ? { ...t, startTime: newStartTime } : t;
            })
          ),
        });

        try {
          const { data } = await api.put<{ task: Task }>(`/tasks/${task.id}`, {
            startTime: newStartTime,
            occurrenceDate: task.date,
            updateType:
              task.recurrenceRule === 'weekly' ? 'this_event_only' : undefined,
          });
          // Sync returned task (critical when a weekly occurrence becomes a standalone override with a new ID)
          if (data?.task) {
            set((state) => ({
              tasks: sortTasksByTime(
                state.tasks.map((t) => {
                  const key = t.occurrenceKey || `${t.id}::${t.date}`;
                  return key === targetKey ? data.task : t;
                })
              ),
            }));
          }
          get().showToast(`Đã dời "${task.title}" sang ${newStartTime} ✓`);
        } catch (err) {
          set({ tasks: previous });
          get().showToast(
            getApiError(err, 'Không thể dời giờ lịch trình, đã hoàn tác.')
          );
        }
      },

      submitNlpInput: async (rawInput) => {
        if (!rawInput.trim() || get().isParsingNlp) return;
        set({ isParsingNlp: true, isNaviThinking: true });
        try {
          const { data } = await api.post<{
            tasks: Task[];
            targetDate: string;
            summary: string;
          }>('/navi/parse', {
            input: rawInput,
            activeDate: get().selectedDate,
          });

          set((state) => ({
            selectedDate: data.targetDate,
            unreadNaviCount: state.unreadNaviCount + 1,
            chatMessages: [
              ...state.chatMessages,
              {
                id: `msg-nlp-${Date.now()}`,
                sender: 'navi',
                content: `${data.summary}\n${data.tasks
                  .map((t) => `• **${t.startTime}** — ${t.title}`)
                  .join('\n')}`,
                timestamp: new Date().toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
                createdTasksCount: data.tasks.length,
              },
            ],
          }));
          await get().fetchTasks(data.targetDate);
          get().showToast(data.summary);
        } catch (err) {
          get().showToast(
            getApiError(err, 'Navi gặp trục trặc khi bóc tách lịch trình.')
          );
        } finally {
          set({ isParsingNlp: false, isNaviThinking: false });
        }
      },

      regenerateTaskSuggestion: async (taskId, occurrenceDate) => {
        if (get().regeneratingTaskId) return;
        set({ regeneratingTaskId: taskId, isNaviThinking: true });
        try {
          await api.post<{ task: Task }>(`/tasks/${taskId}/regenerate`, {
            occurrenceDate,
            updateType: 'this_event_only',
          });
          await get().fetchTasks(occurrenceDate);
          get().showToast('Navi đã đổi gợi ý mới cho ngày này');
        } catch (err) {
          get().showToast(
            getApiError(err, 'Navi không thể đổi gợi ý lúc này.')
          );
        } finally {
          set({ regeneratingTaskId: null, isNaviThinking: false });
        }
      },

      sendChatMessage: async (content) => {
        const trimmed = content.trim();
        if (!trimmed || get().isNaviThinking) return;

        const userMsg: ChatMessage = {
          id: `msg-user-${Date.now()}`,
          sender: 'user',
          content: trimmed,
          timestamp: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };

        set((state) => ({
          chatMessages: [...state.chatMessages, userMsg],
          isNaviThinking: true,
        }));

        try {
          const recentHistory = get()
            .chatMessages.slice(-7, -1)
            .map((m) => ({
              role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
              content: m.content,
            }));

          const { data } = await api.post<{
            message?: string;
            reply?: string;
            action_taken?: boolean;
            tasks_mutated?: boolean;
            profile_mutated?: boolean;
            executed_tools?: string[];
            targetDate?: string;
            quickActions?: string[];
          }>('/navi/chat', {
            message: trimmed,
            activeDate: get().selectedDate,
            history: recentHistory,
          });

          const responseText =
            data.message || data.reply || 'Em đã xử lý xong yêu cầu của bạn ✨';
          const actionTaken = Boolean(data.action_taken);

          const naviMsg: ChatMessage = {
            id: `msg-navi-${Date.now()}`,
            sender: 'navi',
            content: responseText,
            timestamp: new Date().toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            actionTaken,
            executedTools: data.executed_tools,
            quickActions: data.quickActions,
          };

          set((state) => ({
            chatMessages: [...state.chatMessages, naviMsg],
            selectedDate: data.targetDate ?? state.selectedDate,
          }));

          // Agentic Copilot Live State Sync: automatically refresh affected DB views
          if (actionTaken) {
            const refreshJobs: Promise<void>[] = [];
            if (data.tasks_mutated !== false) {
              refreshJobs.push(
                get().fetchTasks(data.targetDate || get().selectedDate)
              );
            }
            if (data.profile_mutated) {
              refreshJobs.push(useAuthStore.getState().fetchProfile());
            }
            await Promise.all(refreshJobs);
            get().showToast('Navi đã tự động cập nhật dữ liệu cho bạn ✨');
          }
        } catch (err) {
          get().showToast(
            getApiError(err, 'Không thể kết nối tới trợ lý Navi.')
          );
        } finally {
          set({ isNaviThinking: false });
        }
      },
    }),
    {
      name: 'dayflow-ui-prefs-v4',
      partialize: (state) => ({
        theme: state.theme,
      }),
    }
  )
);
