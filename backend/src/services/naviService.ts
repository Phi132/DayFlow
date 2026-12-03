import OpenAI from 'openai';
import dotenv from 'dotenv';
import { query } from '../config/db';
import {
  AiTemplate,
  CustomCategory,
  NaviExpansion,
  RecurrenceRule,
  RecurrenceUpdateType,
  TaskCategory,
  TaskDTO,
  UserPreferences,
} from '../types';
import {
  buildFallbackChatReply,
  buildFallbackExpansion,
  getTodayISO,
  inferCategory,
  ParsedTaskSeed,
  parseFallbackSchedule,
} from './naviFallback';
import {
  createTaskInDB,
  deleteTaskWithRecurrence,
  getProjectedTasks,
  toggleTaskOccurrenceCompletion,
  updateTaskWithRecurrence,
} from './scheduleService';

dotenv.config();

const apiKey = process.env.OPENAI_API_KEY?.trim();
const modelName = process.env.OPENAI_MODEL || 'gpt-4o-mini';

const openaiClient = apiKey ? new OpenAI({ apiKey }) : null;

export function isRealAIEnabled(): boolean {
  return Boolean(openaiClient);
}

export interface CategoryBlueprint {
  categoryId: string;
  categoryName: string;
  aiTemplate: AiTemplate;
  customPrompt?: string;
}

export interface AgentChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface NaviAgentResult {
  message: string;
  action_taken: boolean;
  tasks_mutated: boolean;
  profile_mutated: boolean;
  executed_tools: string[];
  targetDate: string;
  quickActions: string[];
}

const DEFAULT_FALLBACK_CATEGORIES: CustomCategory[] = [
  { id: 'work', name: 'Công việc', color: '#0EA5E9', icon: 'Briefcase', aiTemplate: 'checklist' },
  { id: 'health', name: 'Sức khỏe', color: '#10B981', icon: 'Heart', aiTemplate: 'workout' },
  { id: 'diet', name: 'Ăn uống', color: '#14B8A6', icon: 'Utensils', aiTemplate: 'diet' },
  { id: 'study', name: 'Học tập', color: '#06B6D4', icon: 'BookOpen', aiTemplate: 'pomodoro' },
];

const VALID_AI_TEMPLATES = new Set<AiTemplate>([
  'checklist',
  'workout',
  'diet',
  'pomodoro',
  'custom',
]);

function defaultTemplateForCategory(categoryId: string): AiTemplate {
  if (categoryId === 'health') return 'workout';
  if (categoryId === 'diet') return 'diet';
  if (categoryId === 'study') return 'pomodoro';
  return 'checklist';
}

function normalizeVietnameseText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function getCurrentServerTimeHHMM(): string {
  return new Date().toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function hhmmToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizeTimeHHMM(raw?: string): string | undefined {
  if (!raw) return undefined;
  const m = raw.trim().match(/^(\d{1,2})\s*[:hg]\s*(\d{0,2})$/i);
  if (!m) return undefined;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2] || 0)));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

async function getUserPreferencesAndCategories(userId: string): Promise<{
  preferences: UserPreferences;
  categories: CustomCategory[];
}> {
  const res = await query<{ preferences: UserPreferences | null }>(
    'SELECT preferences FROM users WHERE id = $1',
    [userId]
  );
  const prefs: UserPreferences = res.rows[0]?.preferences || {
    workStart: '08:30',
    workEnd: '18:00',
    interests: [],
    bio: '',
    categories: DEFAULT_FALLBACK_CATEGORIES,
  };
  const categories =
    Array.isArray(prefs.categories) && prefs.categories.length > 0
      ? prefs.categories
      : DEFAULT_FALLBACK_CATEGORIES;
  return { preferences: prefs, categories };
}

/**
 * Resolve user's Dynamic AI Blueprint for a given categoryId from PostgreSQL users.preferences JSONB
 */
export async function resolveUserCategoryBlueprint(
  userId: string,
  categoryId: string
): Promise<CategoryBlueprint> {
  try {
    const { categories } = await getUserPreferencesAndCategories(userId);
    const matched = categories.find(
      (c) =>
        c.id === categoryId ||
        normalizeVietnameseText(c.name) === normalizeVietnameseText(categoryId)
    );
    if (matched) {
      return {
        categoryId: matched.id,
        categoryName: matched.name,
        aiTemplate: matched.aiTemplate || defaultTemplateForCategory(matched.id),
        customPrompt: matched.customPrompt,
      };
    }
  } catch (err) {
    console.warn('[Navi Blueprint] Lookup fallback:', (err as Error).message);
  }

  return {
    categoryId,
    categoryName: categoryId,
    aiTemplate: defaultTemplateForCategory(categoryId),
  };
}

/**
 * Build deterministic Blueprint-matched fallback JSON when OPENAI_API_KEY is not configured
 */
function buildBlueprintFallback(
  title: string,
  blueprint: CategoryBlueprint,
  startTime: string,
  dateISO: string,
  variant: number
): NaviExpansion {
  const { aiTemplate, customPrompt, categoryName } = blueprint;

  if (aiTemplate === 'workout') {
    const base = buildFallbackExpansion(title, 'health', startTime, dateISO, variant);
    if (base && typeof base === 'object' && 'weeklyPlan' in base && Array.isArray(base.weeklyPlan)) {
      const idx = (base.activeDayIndex as number) || 0;
      const activeDay = base.weeklyPlan[idx] || base.weeklyPlan[0];
      return {
        ...base,
        type: 'workout',
        exercises: activeDay?.exercises || [],
      };
    }
    return base;
  }

  if (aiTemplate === 'diet') {
    return buildFallbackExpansion(title, 'diet', startTime, dateISO, variant);
  }

  if (aiTemplate === 'pomodoro') {
    const base = buildFallbackExpansion(title, 'study', startTime, dateISO, variant);
    if (base && typeof base === 'object' && 'segments' in base && Array.isArray(base.segments)) {
      return {
        ...base,
        type: 'pomodoro',
        blocks: base.segments,
      };
    }
    return base;
  }

  if (aiTemplate === 'custom') {
    const promptNote = customPrompt?.trim()
      ? customPrompt.trim()
      : 'Gợi ý chi tiết, thực tế và ngắn gọn.';
    return {
      type: 'custom',
      title: `${title} — ${categoryName}`,
      content: [
        `### Kế hoạch thực hiện: ${title}`,
        '',
        `- **Mục tiêu trọng tâm:** Hoàn thành dứt điểm hoạt động lúc **${startTime}** với chất lượng cao nhất.`,
        `- **Bước 1 (Chuẩn bị 5p):** Dọn không gian, tắt thông báo gây xao nhãng và chuẩn bị tài nguyên cần thiết.`,
        `- **Bước 2 (Thực thi chính):** Tập trung sâu vào phần giá trị nhất, ghi nhanh ý tưởng phát sinh.`,
        `- **Bước 3 (Tổng kết 5p):** Đánh giá kết quả và ghi chú cho lần tiếp theo.`,
        '',
        `> *Áp dụng theo Custom Prompt:* "${promptNote}"`,
      ].join('\n'),
      naviTip:
        'Bạn có thể cấu hình OPENAI_API_KEY trong backend/.env để Navi chạy trực tiếp Custom Prompt bằng GPT.',
    };
  }

  const baseWork = buildFallbackExpansion(title, 'work', startTime, dateISO, variant);
  const rawList =
    baseWork &&
    typeof baseWork === 'object' &&
    'checklist' in baseWork &&
    Array.isArray(baseWork.checklist)
      ? (baseWork.checklist as string[])
      : [
          `Chuẩn bị trước khi bắt đầu "${title}"`,
          'Hoàn thành mục tiêu cốt lõi trong 30 phút đầu',
          'Kiểm tra lại kết quả & tổng kết nhanh',
        ];

  return {
    type: 'checklist',
    title: `Smart Checklist — ${title}`,
    items: rawList.map((label) => ({ label, checked: false })),
    naviTip:
      (baseWork && typeof baseWork === 'object' && 'naviTip' in baseWork
        ? String(baseWork.naviTip)
        : undefined) ||
      'Tick hoàn thành từng đầu việc trực tiếp — trạng thái sẽ tự động lưu vào cơ sở dữ liệu.',
  };
}

/**
 * Dynamic AI Prompt Injection for Task Blueprints
 */
export async function generateNaviExpansionAI(
  title: string,
  category: TaskCategory,
  startTime: string,
  dateISO: string,
  variant = 0,
  userId?: string
): Promise<NaviExpansion> {
  const blueprint: CategoryBlueprint = userId
    ? await resolveUserCategoryBlueprint(userId, category)
    : {
        categoryId: category,
        categoryName: category,
        aiTemplate: defaultTemplateForCategory(category),
      };

  if (!openaiClient) {
    return buildBlueprintFallback(title, blueprint, startTime, dateISO, variant);
  }

  const templatePrompts: Record<AiTemplate, string> = {
    checklist: `Format output dưới dạng JSON với mảng "items" gồm { "label": string, "checked": false }:
{
  "type": "checklist",
  "title": "string",
  "items": [{ "label": "string", "checked": false }],
  "naviTip": "string"
}`,
    workout: `Format output dưới dạng JSON với mảng "exercises" gồm { "name", "sets", "reps", "rest" }:
{
  "type": "workout",
  "summary": "string",
  "caloriesBurnEstimate": 380,
  "exercises": [{ "name": "string", "sets": 4, "reps": "10–12 reps", "rest": "60s" }],
  "naviTip": "string"
}`,
    diet: `Format output dưới dạng JSON có "mealName", "calories", "macros", và mảng "ingredients":
{
  "type": "diet",
  "mealPeriod": "Bữa sáng" | "Bữa trưa" | "Bữa tối" | "Bữa phụ",
  "mealName": "string",
  "calories": 480,
  "prepTime": "15 phút",
  "macros": { "protein": 32, "carbs": 46, "fat": 15 },
  "ingredients": ["string"],
  "naviTip": "string"
}`,
    pomodoro: `Format output dưới dạng JSON với mảng "blocks" chia lộ trình theo phút:
{
  "type": "pomodoro",
  "topic": "string",
  "totalMinutes": 45,
  "blocks": [
    { "id": "b1", "phase": "string", "durationMinutes": 15, "description": "string", "technique": "string" }
  ],
  "naviTip": "string"
}`,
    custom: `Tuân thủ NGHIÊM NGẶT chỉ dẫn tùy chỉnh sau của người dùng:
"""
${blueprint.customPrompt || 'Đưa ra gợi ý ngắn gọn, rõ ràng dưới dạng Markdown.'}
"""
Đặt toàn bộ nội dung gợi ý (định dạng Markdown đẹp mắt) vào trường "content" của JSON:
{
  "type": "custom",
  "title": "string",
  "content": "markdown string",
  "naviTip": "string"
}`,
  };

  try {
    const completion = await openaiClient.chat.completions.create({
      model: modelName,
      response_format: { type: 'json_object' },
      temperature: 0.75,
      messages: [
        {
          role: 'system',
          content: `Bạn là Navi, trợ lý AI của ứng dụng DayFlow. CHỈ trả về JSON hợp lệ theo đúng blueprint sau:\n${
            templatePrompts[blueprint.aiTemplate]
          }`,
        },
        {
          role: 'user',
          content: `Tạo gợi ý phiên bản #${variant + 1} cho hoạt động "${title}" thuộc danh mục "${
            blueprint.categoryName
          }" lúc ${startTime} ngày ${dateISO}. Nếu phiên bản > 1, hãy đổi nội dung mới mẻ khác trước.`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (content) {
      const parsed = JSON.parse(content) as NaviExpansion;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[Navi AI] OpenAI blueprint fallback:', (err as Error).message);
  }

  return buildBlueprintFallback(title, blueprint, startTime, dateISO, variant);
}

/**
 * Parse Vietnamese natural language schedule via OpenAI JSON mode
 */
export async function parseScheduleWithAI(
  rawInput: string,
  activeDateISO: string
): Promise<{ tasks: ParsedTaskSeed[]; targetDate: string; summary: string }> {
  const refDate = activeDateISO || getTodayISO();

  if (!openaiClient) {
    return parseFallbackSchedule(rawInput, refDate);
  }

  try {
    const completion = await openaiClient.chat.completions.create({
      model: modelName,
      response_format: { type: 'json_object' },
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: `Bạn là Navi, bộ bóc tách lịch trình tiếng Việt của DayFlow. Hôm nay là ${getTodayISO()}, ngày đang chọn là ${refDate}.
Trả về JSON đúng cấu trúc:
{
  "targetDate": "YYYY-MM-DD",
  "summary": "Câu tóm tắt ngắn bằng tiếng Việt",
  "tasks": [
    {
      "title": "Tên việc ngắn gọn tiếng Việt",
      "date": "YYYY-MM-DD",
      "startTime": "HH:mm",
      "durationMinutes": 45,
      "category": "health" | "diet" | "study" | "work"
    }
  ]
}`,
        },
        {
          role: 'user',
          content: rawInput,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (content) {
      const parsed = JSON.parse(content) as {
        targetDate?: string;
        summary?: string;
        tasks?: Array<Partial<ParsedTaskSeed>>;
      };

      if (Array.isArray(parsed.tasks) && parsed.tasks.length > 0) {
        const targetDate = parsed.targetDate || refDate;
        const normalized: ParsedTaskSeed[] = parsed.tasks.map((t) => {
          const title = (t.title || 'Công việc mới').trim();
          const category: TaskCategory =
            typeof t.category === 'string' && t.category.trim()
              ? t.category.trim()
              : inferCategory(title);
          return {
            title,
            date: t.date || targetDate,
            startTime: t.startTime || '08:00',
            durationMinutes: Number(t.durationMinutes) || 45,
            category,
          };
        });

        return {
          tasks: normalized,
          targetDate,
          summary:
            parsed.summary ||
            `Navi đã bóc tách và thêm ${normalized.length} lịch trình cho bạn!`,
        };
      }
    }
  } catch (err) {
    console.warn('[Navi AI] OpenAI parse fallback:', (err as Error).message);
  }

  return parseFallbackSchedule(rawInput, refDate);
}

// ============================================================================
// AGENTIC COPILOT — OPENAI FUNCTION CALLING (TOOLS & EXECUTION LOOP)
// ============================================================================

export const NAVI_AGENT_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_today_schedule',
      description:
        'Truy vấn danh sách toàn bộ lịch trình của hôm nay hoặc một ngày cụ thể (YYYY-MM-DD) kèm ID, giờ bắt đầu (startTime), thời lượng, trạng thái hoàn thành và mốc giờ hiện tại.',
      parameters: {
        type: 'object',
        properties: {
          date: {
            type: 'string',
            description:
              'Ngày cần xem theo định dạng YYYY-MM-DD. Bỏ trống để lấy ngày đang chọn / hôm nay.',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_new_task',
      description:
        'Tạo một công việc / lịch trình mới trực tiếp vào Database PostgreSQL.',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Tên ngắn gọn của công việc (VD: "Tập gym", "Họp nhóm").',
          },
          time: {
            type: 'string',
            description: 'Giờ bắt đầu theo định dạng 24h HH:mm (VD: "17:00", "08:30").',
          },
          date: {
            type: 'string',
            description: 'Ngày thực hiện YYYY-MM-DD (mặc định là ngày đang chọn).',
          },
          durationMinutes: {
            type: 'number',
            description: 'Thời lượng công việc tính bằng phút (mặc định 45).',
          },
          categoryId: {
            type: 'string',
            description:
              'ID danh mục của user (VD: "work", "health", "diet", "study" hoặc ID danh mục tùy chỉnh).',
          },
          recurrenceRule: {
            type: 'string',
            enum: ['none', 'weekly'],
            description: 'Lặp hàng tuần ("weekly") hoặc chỉ một lần ("none").',
          },
          ai_details: {
            type: 'object',
            description:
              'Tùy chọn chi tiết JSON theo Blueprint (checklist items, workout exercises, diet macros...). Bỏ trống để hệ thống tự sinh theo Blueprint danh mục.',
          },
        },
        required: ['title', 'time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_task',
      description:
        'Chỉnh sửa 1 công việc đơn lẻ: dời giờ bắt đầu, đổi tên, đổi ngày, đổi danh mục, hoặc đánh dấu hoàn thành / chưa hoàn thành. (KHÔNG gọi nhiều lần cho cập nhật hàng loạt — hãy dùng bulk_update_tasks).',
      parameters: {
        type: 'object',
        properties: {
          taskId: {
            type: 'string',
            description: 'UUID của công việc (lấy từ get_today_schedule hoặc context).',
          },
          taskTitleQuery: {
            type: 'string',
            description:
              'Từ khóa tên công việc nếu không chắc UUID (VD: "tập gym", "ăn sáng").',
          },
          occurrenceDate: {
            type: 'string',
            description: 'Ngày của công việc cần sửa (YYYY-MM-DD).',
          },
          newTime: {
            type: 'string',
            description: 'Giờ bắt đầu mới theo định dạng HH:mm (VD: "17:00").',
          },
          newTitle: {
            type: 'string',
            description: 'Tên mới của công việc.',
          },
          newDate: {
            type: 'string',
            description: 'Ngày mới (YYYY-MM-DD) nếu dời sang ngày khác.',
          },
          newDurationMinutes: {
            type: 'number',
            description: 'Thời lượng mới tính bằng phút.',
          },
          newCategoryId: {
            type: 'string',
            description: 'ID danh mục mới.',
          },
          completed: {
            type: 'boolean',
            description: 'true để đánh dấu hoàn thành, false để đánh dấu chưa xong.',
          },
          updateType: {
            type: 'string',
            enum: ['this_event_only', 'this_and_future'],
            description:
              'Phạm vi áp dụng cho lịch lặp hàng tuần. Mặc định "this_event_only" để bảo toàn lịch sử.',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'bulk_update_tasks',
      description:
        'Cập nhật HÀNG LOẠT nhiều công việc cùng lúc trong 1 lần gọi duy nhất (VD: đánh dấu hoàn thành tất cả các việc từ sáng tới giờ, đổi danh mục hàng loạt, dời nhiều việc sang ngày khác hoặc lùi giờ). Tự động bảo toàn lịch sử lặp (Split Recurrence).',
      parameters: {
        type: 'object',
        properties: {
          taskIds: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Mảng các UUID công việc cần cập nhật hàng loạt (bắt buộc lấy chính xác từ get_today_schedule).',
          },
          occurrenceDate: {
            type: 'string',
            description:
              'Ngày áp dụng theo định dạng YYYY-MM-DD (mặc định là ngày đang chọn / hôm nay).',
          },
          updates: {
            type: 'object',
            description: 'Đối tượng chứa các trường cần cập nhật cho toàn bộ taskIds.',
            properties: {
              completed: {
                type: 'boolean',
                description:
                  'true để đánh dấu hoàn thành hàng loạt, false để đánh dấu chưa hoàn thành.',
              },
              newCategoryId: {
                type: 'string',
                description: 'ID danh mục mới muốn gán cho toàn bộ taskIds.',
              },
              newDate: {
                type: 'string',
                description: 'Ngày mới (YYYY-MM-DD) nếu dời hàng loạt sang ngày khác.',
              },
              newTime: {
                type: 'string',
                description: 'Giờ bắt đầu mới (HH:mm) nếu đặt cùng một mốc giờ.',
              },
              shiftMinutes: {
                type: 'number',
                description:
                  'Dời giờ tương đối theo số phút cho từng việc (VD: 30 để lùi 30 phút, -15 để sớm 15 phút).',
              },
              updateType: {
                type: 'string',
                enum: ['this_event_only', 'this_and_future'],
                description:
                  'Phạm vi cho lịch lặp hàng tuần. Mặc định "this_event_only" để bảo toàn lịch sử.',
              },
            },
          },
        },
        required: ['taskIds', 'updates'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_task',
      description: 'Xóa một công việc khỏi lịch trình.',
      parameters: {
        type: 'object',
        properties: {
          taskId: {
            type: 'string',
            description: 'UUID của công việc cần xóa.',
          },
          taskTitleQuery: {
            type: 'string',
            description: 'Từ khóa tên công việc cần xóa nếu chưa có UUID.',
          },
          occurrenceDate: {
            type: 'string',
            description: 'Ngày của công việc cần xóa (YYYY-MM-DD).',
          },
          deleteType: {
            type: 'string',
            enum: ['this_event_only', 'this_and_future'],
            description:
              'Mặc định "this_event_only" để chỉ xóa riêng ngày đó và bảo toàn lịch sử quá khứ.',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_category_color',
      description:
        'Đổi mã màu HEX hoặc định dạng AI Blueprint của một Danh mục trong bảng users.preferences.',
      parameters: {
        type: 'object',
        properties: {
          categoryId: {
            type: 'string',
            description:
              'ID hoặc tên danh mục cần đổi (VD: "health", "work", "Sức khỏe", "Công việc").',
          },
          newColorHex: {
            type: 'string',
            description: 'Mã màu HEX hợp lệ dạng #RRGGBB (VD: "#EC4899", "#10B981").',
          },
          newAiTemplate: {
            type: 'string',
            enum: ['checklist', 'workout', 'diet', 'pomodoro', 'custom'],
            description: 'Tùy chọn đổi định dạng AI Blueprint của danh mục.',
          },
          newName: {
            type: 'string',
            description: 'Tùy chọn đổi tên hiển thị của danh mục.',
          },
        },
        required: ['categoryId'],
      },
    },
  },
];

interface ToolExecutionContext {
  userId: string;
  activeDateISO: string;
  currentTime: string;
  actionTaken: boolean;
  tasksMutated: boolean;
  profileMutated: boolean;
  executedTools: string[];
  targetDate: string;
}

async function resolveTaskForTool(
  userId: string,
  dateISO: string,
  taskId?: string,
  taskTitleQuery?: string
): Promise<TaskDTO | null> {
  const dayTasks = await getProjectedTasks(userId, dateISO, dateISO);

  if (taskId) {
    const exact = dayTasks.find((t) => t.id === taskId);
    if (exact) return exact;
  }

  if (taskTitleQuery?.trim()) {
    const needle = normalizeVietnameseText(taskTitleQuery);
    const matched =
      dayTasks.find((t) => normalizeVietnameseText(t.title) === needle) ||
      dayTasks.find((t) => normalizeVietnameseText(t.title).includes(needle)) ||
      dayTasks.find((t) => needle.includes(normalizeVietnameseText(t.title)));
    if (matched) return matched;
  }

  return null;
}

async function executeNaviTool(
  ctx: ToolExecutionContext,
  toolName: string,
  rawArgs: Record<string, unknown>
): Promise<Record<string, unknown>> {
  ctx.executedTools.push(toolName);

  switch (toolName) {
    case 'get_today_schedule': {
      const targetDate =
        typeof rawArgs.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.date)
          ? rawArgs.date
          : ctx.activeDateISO;
      const tasks = await getProjectedTasks(ctx.userId, targetDate, targetDate);
      return {
        ok: true,
        date: targetDate,
        currentTime: ctx.currentTime,
        total: tasks.length,
        completed: tasks.filter((t) => t.completed).length,
        tasks: tasks.map((t) => ({
          id: t.id,
          title: t.title,
          startTime: t.startTime,
          durationMinutes: t.durationMinutes,
          category: t.category,
          completed: t.completed,
          recurrenceRule: t.recurrenceRule,
        })),
      };
    }

    case 'add_new_task': {
      const title = String(rawArgs.title || '').trim();
      const time = normalizeTimeHHMM(String(rawArgs.time || '09:00')) || '09:00';
      const date =
        typeof rawArgs.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.date)
          ? rawArgs.date
          : ctx.activeDateISO;
      const durationMinutes = Number(rawArgs.durationMinutes) || 45;
      const categoryId =
        typeof rawArgs.categoryId === 'string' && rawArgs.categoryId.trim()
          ? rawArgs.categoryId.trim()
          : inferCategory(title);
      const recurrenceRule: RecurrenceRule =
        rawArgs.recurrenceRule === 'weekly' ? 'weekly' : 'none';

      if (!title) {
        return { ok: false, error: 'Thiếu tên công việc (title).' };
      }

      const providedAiDetails =
        rawArgs.ai_details && typeof rawArgs.ai_details === 'object'
          ? (rawArgs.ai_details as NaviExpansion)
          : await generateNaviExpansionAI(title, categoryId, time, date, 0, ctx.userId);

      const created = await createTaskInDB({
        userId: ctx.userId,
        date,
        endDate: recurrenceRule === 'weekly' ? null : date,
        startTime: time,
        durationMinutes,
        title,
        category: categoryId,
        recurrenceRule,
        naviVariant: 0,
        aiDetails: providedAiDetails,
      });

      ctx.actionTaken = true;
      ctx.tasksMutated = true;
      ctx.targetDate = date;

      return {
        ok: true,
        task: {
          id: created.id,
          title: created.title,
          date: created.date,
          startTime: created.startTime,
          category: created.category,
        },
      };
    }

    case 'update_task': {
      const occDate =
        typeof rawArgs.occurrenceDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.occurrenceDate)
          ? rawArgs.occurrenceDate
          : ctx.activeDateISO;

      const target = await resolveTaskForTool(
        ctx.userId,
        occDate,
        typeof rawArgs.taskId === 'string' ? rawArgs.taskId : undefined,
        typeof rawArgs.taskTitleQuery === 'string'
          ? rawArgs.taskTitleQuery
          : undefined
      );

      if (!target) {
        return {
          ok: false,
          error: `Không tìm thấy công việc phù hợp trong ngày ${occDate}.`,
        };
      }

      const updateType: RecurrenceUpdateType =
        rawArgs.updateType === 'this_and_future'
          ? 'this_and_future'
          : 'this_event_only';

      let activeTaskId = target.id;
      const newTime = normalizeTimeHHMM(
        typeof rawArgs.newTime === 'string' ? rawArgs.newTime : undefined
      );
      const newTitle =
        typeof rawArgs.newTitle === 'string' && rawArgs.newTitle.trim()
          ? rawArgs.newTitle.trim()
          : undefined;
      const newDate =
        typeof rawArgs.newDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.newDate)
          ? rawArgs.newDate
          : undefined;
      const newDuration =
        typeof rawArgs.newDurationMinutes === 'number' && rawArgs.newDurationMinutes > 0
          ? rawArgs.newDurationMinutes
          : undefined;
      const newCategory =
        typeof rawArgs.newCategoryId === 'string' && rawArgs.newCategoryId.trim()
          ? rawArgs.newCategoryId.trim()
          : undefined;

      let updatedResult: TaskDTO | null = target;

      if (newTime || newTitle || newDate || newDuration || newCategory) {
        updatedResult = await updateTaskWithRecurrence({
          userId: ctx.userId,
          taskId: target.id,
          occurrenceDate: occDate,
          updateType,
          updates: {
            startTime: newTime,
            title: newTitle,
            date: newDate,
            durationMinutes: newDuration,
            category: newCategory,
          },
        });
        if (updatedResult) {
          activeTaskId = updatedResult.id;
        }
      }

      let finalCompleted = updatedResult?.completed ?? target.completed;
      if (typeof rawArgs.completed === 'boolean' && rawArgs.completed !== finalCompleted) {
        const toggleRes = await toggleTaskOccurrenceCompletion({
          userId: ctx.userId,
          taskId: activeTaskId,
          occurrenceDate: newDate || occDate,
        });
        if (toggleRes) {
          finalCompleted = toggleRes.completed;
        }
      }

      ctx.actionTaken = true;
      ctx.tasksMutated = true;
      if (newDate) ctx.targetDate = newDate;

      return {
        ok: true,
        updated: {
          id: activeTaskId,
          title: newTitle || target.title,
          startTime: newTime || target.startTime,
          date: newDate || occDate,
          completed: finalCompleted,
        },
      };
    }

    case 'bulk_update_tasks': {
      const rawTaskIds = Array.isArray(rawArgs.taskIds) ? rawArgs.taskIds : [];
      const uniqueIds = Array.from(
        new Set(
          rawTaskIds
            .map((id) => String(id || '').trim())
            .filter((id) => id.length > 0)
        )
      );

      if (uniqueIds.length === 0) {
        return {
          ok: false,
          error: 'Danh sách taskIds trống — không có công việc nào để cập nhật.',
        };
      }

      const updates =
        rawArgs.updates && typeof rawArgs.updates === 'object'
          ? (rawArgs.updates as {
              completed?: boolean;
              newCategoryId?: string;
              newDate?: string;
              newTime?: string;
              shiftMinutes?: number;
              updateType?: RecurrenceUpdateType;
            })
          : {};

      const occDate =
        typeof rawArgs.occurrenceDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.occurrenceDate)
          ? rawArgs.occurrenceDate
          : ctx.activeDateISO;

      const dayTasks = await getProjectedTasks(ctx.userId, occDate, occDate);
      const idSet = new Set(uniqueIds);
      const matchedTasks = dayTasks.filter((t) => idSet.has(t.id));

      if (matchedTasks.length === 0) {
        return {
          ok: false,
          error: `Không tìm thấy công việc nào khớp với taskIds trong ngày ${occDate}.`,
        };
      }

      const updateType: RecurrenceUpdateType =
        updates.updateType === 'this_and_future'
          ? 'this_and_future'
          : 'this_event_only';

      const newTime = normalizeTimeHHMM(
        typeof updates.newTime === 'string' ? updates.newTime : undefined
      );
      const newDate =
        typeof updates.newDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(updates.newDate)
          ? updates.newDate
          : undefined;
      const newCategoryId =
        typeof updates.newCategoryId === 'string' && updates.newCategoryId.trim()
          ? updates.newCategoryId.trim()
          : undefined;
      const shiftMinutes =
        typeof updates.shiftMinutes === 'number' &&
        Number.isFinite(updates.shiftMinutes) &&
        updates.shiftMinutes !== 0
          ? updates.shiftMinutes
          : undefined;

      const hasFieldMutations = Boolean(
        newTime || newDate || newCategoryId || shiftMinutes
      );

      // FAST-PATH SQL BATCH: Pure completion bulk update (respects Split Recurrence!)
      if (!hasFieldMutations && typeof updates.completed === 'boolean') {
        const singleIds = matchedTasks
          .filter((t) => t.recurrenceRule === 'none')
          .map((t) => t.id);
        const weeklyIds = matchedTasks
          .filter((t) => t.recurrenceRule === 'weekly')
          .map((t) => t.id);

        const nextStatus = updates.completed ? 'completed' : 'pending';
        const batchQueries: Promise<unknown>[] = [];

        if (singleIds.length > 0) {
          batchQueries.push(
            query(
              `UPDATE tasks
               SET status = $1
               WHERE user_id = $2 AND id = ANY($3::uuid[])`,
              [nextStatus, ctx.userId, singleIds]
            )
          );
        }

        if (weeklyIds.length > 0) {
          batchQueries.push(
            query(
              `INSERT INTO task_exceptions (task_id, exception_date, is_cancelled, completed_override)
               SELECT tid, $2::date, false, $3
               FROM UNNEST($1::uuid[]) AS tid
               ON CONFLICT (task_id, exception_date)
               DO UPDATE SET completed_override = EXCLUDED.completed_override`,
              [weeklyIds, occDate, updates.completed]
            )
          );
        }

        await Promise.all(batchQueries);

        ctx.actionTaken = true;
        ctx.tasksMutated = true;

        return {
          ok: true,
          count: matchedTasks.length,
          date: occDate,
          completed: updates.completed,
          updatedTasks: matchedTasks.map((t) => ({
            id: t.id,
            title: t.title,
            startTime: t.startTime,
            completed: updates.completed,
          })),
        };
      }

      // GENERAL PATH: Parallel Promise.all with full Split Recurrence preservation
      const updatedTasks = await Promise.all(
        matchedTasks.map(async (target) => {
          const computedTime =
            newTime ||
            (shiftMinutes !== undefined
              ? minutesToHHMM(hhmmToMinutes(target.startTime) + shiftMinutes)
              : undefined);

          let activeTaskId = target.id;
          let latestCompleted = target.completed;

          if (computedTime || newDate || newCategoryId) {
            const updatedRow = await updateTaskWithRecurrence({
              userId: ctx.userId,
              taskId: target.id,
              occurrenceDate: occDate,
              updateType,
              updates: {
                startTime: computedTime,
                date: newDate,
                category: newCategoryId,
              },
            });
            if (updatedRow) {
              activeTaskId = updatedRow.id;
              latestCompleted = updatedRow.completed;
            }
          }

          if (
            typeof updates.completed === 'boolean' &&
            updates.completed !== latestCompleted
          ) {
            const toggleRes = await toggleTaskOccurrenceCompletion({
              userId: ctx.userId,
              taskId: activeTaskId,
              occurrenceDate: newDate || occDate,
            });
            if (toggleRes) {
              latestCompleted = toggleRes.completed;
            }
          }

          return {
            id: activeTaskId,
            title: target.title,
            startTime: computedTime || target.startTime,
            date: newDate || occDate,
            completed: latestCompleted,
          };
        })
      );

      ctx.actionTaken = true;
      ctx.tasksMutated = true;
      if (newDate) ctx.targetDate = newDate;

      return {
        ok: true,
        count: updatedTasks.length,
        date: newDate || occDate,
        updatedTasks,
      };
    }

    case 'delete_task': {
      const occDate =
        typeof rawArgs.occurrenceDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.occurrenceDate)
          ? rawArgs.occurrenceDate
          : ctx.activeDateISO;

      const target = await resolveTaskForTool(
        ctx.userId,
        occDate,
        typeof rawArgs.taskId === 'string' ? rawArgs.taskId : undefined,
        typeof rawArgs.taskTitleQuery === 'string'
          ? rawArgs.taskTitleQuery
          : undefined
      );

      if (!target) {
        return {
          ok: false,
          error: `Không tìm thấy công việc cần xóa trong ngày ${occDate}.`,
        };
      }

      const deleteType: RecurrenceUpdateType =
        rawArgs.deleteType === 'this_and_future'
          ? 'this_and_future'
          : 'this_event_only';

      const ok = await deleteTaskWithRecurrence({
        userId: ctx.userId,
        taskId: target.id,
        occurrenceDate: occDate,
        deleteType,
      });

      if (!ok) {
        return { ok: false, error: 'Không thể xóa công việc.' };
      }

      ctx.actionTaken = true;
      ctx.tasksMutated = true;

      return {
        ok: true,
        deleted: { id: target.id, title: target.title, date: occDate },
      };
    }

    case 'update_category_color': {
      const categoryKey = String(rawArgs.categoryId || '').trim();
      const newColorHex =
        typeof rawArgs.newColorHex === 'string' ? rawArgs.newColorHex.trim() : undefined;
      const newAiTemplate =
        typeof rawArgs.newAiTemplate === 'string' &&
        VALID_AI_TEMPLATES.has(rawArgs.newAiTemplate as AiTemplate)
          ? (rawArgs.newAiTemplate as AiTemplate)
          : undefined;
      const newName =
        typeof rawArgs.newName === 'string' && rawArgs.newName.trim()
          ? rawArgs.newName.trim().slice(0, 40)
          : undefined;

      if (newColorHex && !/^#[0-9A-Fa-f]{6}$/.test(newColorHex)) {
        return {
          ok: false,
          error: `Mã màu "${newColorHex}" không hợp lệ. Cần định dạng #RRGGBB.`,
        };
      }

      const { preferences, categories } = await getUserPreferencesAndCategories(
        ctx.userId
      );
      const needle = normalizeVietnameseText(categoryKey);
      const idx = categories.findIndex(
        (c) =>
          normalizeVietnameseText(c.id) === needle ||
          normalizeVietnameseText(c.name) === needle ||
          normalizeVietnameseText(c.name).includes(needle)
      );

      if (idx === -1) {
        return {
          ok: false,
          error: `Không tìm thấy danh mục "${categoryKey}". Danh mục hiện có: ${categories
            .map((c) => `${c.name} (${c.id})`)
            .join(', ')}.`,
        };
      }

      const updatedCat: CustomCategory = {
        ...categories[idx],
        ...(newColorHex ? { color: newColorHex.toUpperCase() } : {}),
        ...(newAiTemplate ? { aiTemplate: newAiTemplate } : {}),
        ...(newName ? { name: newName } : {}),
      };

      const nextCategories = categories.map((c, i) => (i === idx ? updatedCat : c));
      const nextPreferences: UserPreferences = {
        ...preferences,
        categories: nextCategories,
      };

      await query(`UPDATE users SET preferences = $1::jsonb WHERE id = $2`, [
        JSON.stringify(nextPreferences),
        ctx.userId,
      ]);

      ctx.actionTaken = true;
      ctx.profileMutated = true;

      return {
        ok: true,
        category: updatedCat,
      };
    }

    default:
      return { ok: false, error: `Tool không được hỗ trợ: ${toolName}` };
  }
}

/**
 * Offline Deterministic Agentic Fallback (when OPENAI_API_KEY is not configured):
 * Supports Time-Aware Bulk Execution (e.g., "đánh dấu hoàn thành các việc từ sáng tới giờ")
 * as well as single-task and category color commands.
 */
async function runOfflineAgentFallback(
  ctx: ToolExecutionContext,
  message: string,
  dayTasks: TaskDTO[]
): Promise<NaviAgentResult> {
  const trimmed = message.trim();
  const normalized = normalizeVietnameseText(trimmed);

  // 0) Time-Aware Bulk Completion Command:
  // e.g. "đánh dấu hoàn thành cho các việc từ sáng tới giờ", "xong hết việc sáng nay", "hoàn thành tất cả hôm nay"
  const isBulkCompletionIntent =
    /(danh dau|hoan thanh|xong|tick|bo chon)/.test(normalized) &&
    /(tu sang|toi gio|den gio|hien tai|bay gio|sang nay|chieu nay|toi nay|tat ca|het|cac viec|nhung viec)/.test(
      normalized
    );

  if (isBulkCompletionIntent) {
    const markAsIncomplete = /(chua xong|bo chon|huy hoan thanh|chua hoan thanh)/.test(
      normalized
    );
    const desiredCompleted = !markAsIncomplete;
    const nowMins = hhmmToMinutes(ctx.currentTime);

    let filtered = dayTasks;
    let scopeDesc = `ngày ${ctx.activeDateISO}`;

    if (/(tu sang.*(toi gio|den gio|bay gio|hien tai)|(toi gio|den gio|bay gio))/.test(normalized)) {
      filtered = dayTasks.filter((t) => hhmmToMinutes(t.startTime) <= nowMins);
      scopeDesc = `từ sáng đến hiện tại (${ctx.currentTime})`;
    } else if (/sang nay|buoi sang/.test(normalized)) {
      filtered = dayTasks.filter((t) => hhmmToMinutes(t.startTime) < 12 * 60);
      scopeDesc = 'buổi sáng nay';
    } else if (/chieu nay|buoi chieu/.test(normalized)) {
      filtered = dayTasks.filter((t) => {
        const m = hhmmToMinutes(t.startTime);
        return m >= 12 * 60 && m < 18 * 60;
      });
      scopeDesc = 'buổi chiều nay';
    } else if (/toi nay|buoi toi/.test(normalized)) {
      filtered = dayTasks.filter((t) => hhmmToMinutes(t.startTime) >= 18 * 60);
      scopeDesc = 'buổi tối nay';
    }

    const targetIds = filtered
      .filter((t) => t.completed !== desiredCompleted)
      .map((t) => t.id);

    if (targetIds.length === 0) {
      return {
        message: `Tất cả công việc **${scopeDesc}** đã ở trạng thái ${
          desiredCompleted ? 'hoàn thành' : 'chưa hoàn thành'
        } rồi bạn nhé ✓`,
        action_taken: false,
        tasks_mutated: false,
        profile_mutated: false,
        executed_tools: ['get_today_schedule'],
        targetDate: ctx.targetDate,
        quickActions: ['Tóm tắt lịch hôm nay'],
      };
    }

    const res = await executeNaviTool(ctx, 'bulk_update_tasks', {
      taskIds: targetIds,
      occurrenceDate: ctx.activeDateISO,
      updates: { completed: desiredCompleted, updateType: 'this_event_only' },
    });

    if (res.ok && Array.isArray(res.updatedTasks)) {
      const list = (res.updatedTasks as Array<{ startTime: string; title: string }>)
        .map((t) => `• **${t.startTime}** — ${t.title}`)
        .join('\n');
      return {
        message: `Em đã đánh dấu **${
          desiredCompleted ? 'hoàn thành' : 'chưa xong'
        }** ${res.count} công việc ${scopeDesc}:\n${list}\n\nTiến độ hôm nay đã được cập nhật ngay rồi nhé 🎉`,
        action_taken: ctx.actionTaken,
        tasks_mutated: ctx.tasksMutated,
        profile_mutated: ctx.profileMutated,
        executed_tools: ctx.executedTools,
        targetDate: ctx.targetDate,
        quickActions: ['Tóm tắt lịch hôm nay', 'Còn việc nào chưa xong?'],
      };
    }
  }

  // 1) Color update command: "đổi màu danh mục <X> sang #HEX / đỏ / xanh / hồng..."
  if (/(doi mau|chinh mau|mau sac).*(danh muc|muc)/i.test(normalized) || /#[0-9a-f]{6}/i.test(trimmed)) {
    const COLOR_MAP: Record<string, string> = {
      do: '#EF4444',
      hong: '#EC4899',
      tim: '#8B5CF6',
      cam: '#F97316',
      vang: '#EAB308',
      'xanh la': '#10B981',
      'xanh duong': '#0EA5E9',
      'xanh bien': '#0EA5E9',
      'xanh ngoc': '#14B8A6',
      cyan: '#06B6D4',
    };
    const hexMatch = trimmed.match(/#[0-9A-Fa-f]{6}/);
    let newColorHex = hexMatch ? hexMatch[0] : undefined;
    if (!newColorHex) {
      for (const [k, hex] of Object.entries(COLOR_MAP)) {
        if (normalized.includes(k)) {
          newColorHex = hex;
          break;
        }
      }
    }
    const { categories } = await getUserPreferencesAndCategories(ctx.userId);
    const matchedCat = categories.find(
      (c) =>
        normalized.includes(normalizeVietnameseText(c.name)) ||
        normalized.includes(normalizeVietnameseText(c.id))
    );
    if (matchedCat && newColorHex) {
      const res = await executeNaviTool(ctx, 'update_category_color', {
        categoryId: matchedCat.id,
        newColorHex,
      });
      if (res.ok) {
        return {
          message: `Em đã đổi màu danh mục **${matchedCat.name}** sang mã **${newColorHex.toUpperCase()}** cho bạn rồi nhé ✨`,
          action_taken: ctx.actionTaken,
          tasks_mutated: ctx.tasksMutated,
          profile_mutated: ctx.profileMutated,
          executed_tools: ctx.executedTools,
          targetDate: ctx.targetDate,
          quickActions: ['Tóm tắt lịch hôm nay', 'Thêm 17h tập gym'],
        };
      }
    }
  }

  // 2) Delete task command: "xóa <tên việc>"
  if (/^(xoa|huy|bo)\s+/i.test(normalized)) {
    const queryText = trimmed
      .replace(/^(xóa|xoa|hủy|huy|bỏ|bo)\s+(lịch|việc|công việc|task)?\s*/i, '')
      .trim();
    if (queryText) {
      const res = await executeNaviTool(ctx, 'delete_task', {
        taskTitleQuery: queryText,
        occurrenceDate: ctx.activeDateISO,
      });
      if (res.ok && res.deleted) {
        const del = res.deleted as { title: string };
        return {
          message: `Em đã xóa **${del.title}** khỏi lịch trình ngày ${ctx.activeDateISO} rồi nhé (lịch sử các tuần trước vẫn được giữ nguyên) ✓`,
          action_taken: ctx.actionTaken,
          tasks_mutated: ctx.tasksMutated,
          profile_mutated: ctx.profileMutated,
          executed_tools: ctx.executedTools,
          targetDate: ctx.targetDate,
          quickActions: ['Tóm tắt lịch hôm nay'],
        };
      }
    }
  }

  // 3) Move / Reschedule task command: "dời / chuyển <tên việc> sang <giờ>"
  const moveMatch = trimmed.match(
    /(?:dời|doi|chuyển|chuyen|đổi giờ|doi gio)\s+(.+?)\s+(?:sang|thành|thanh|lúc|luc|về|ve)\s+(\d{1,2}\s*(?:h|g|:)\s*\d{0,2})/i
  );
  if (moveMatch) {
    const targetTitle = moveMatch[1].replace(/^(lịch|việc|công việc)\s+/i, '').trim();
    const newTime = normalizeTimeHHMM(moveMatch[2]);
    if (targetTitle && newTime) {
      const res = await executeNaviTool(ctx, 'update_task', {
        taskTitleQuery: targetTitle,
        occurrenceDate: ctx.activeDateISO,
        newTime,
      });
      if (res.ok && res.updated) {
        const upd = res.updated as { title: string; startTime: string };
        return {
          message: `Em đã dời **${upd.title}** sang **${upd.startTime}** cho bạn rồi nhé ✨`,
          action_taken: ctx.actionTaken,
          tasks_mutated: ctx.tasksMutated,
          profile_mutated: ctx.profileMutated,
          executed_tools: ctx.executedTools,
          targetDate: ctx.targetDate,
          quickActions: ['Tóm tắt lịch hôm nay'],
        };
      }
    }
  }

  // 4) Single Mark completed command: "đánh dấu xong / hoàn thành <tên việc>"
  const doneMatch = trimmed.match(
    /^(?:đánh dấu xong|danh dau xong|hoàn thành|hoan thanh|tick xong)\s+(.+)/i
  );
  if (doneMatch) {
    const targetTitle = doneMatch[1].replace(/^(lịch|việc|công việc)\s+/i, '').trim();
    if (targetTitle) {
      const res = await executeNaviTool(ctx, 'update_task', {
        taskTitleQuery: targetTitle,
        occurrenceDate: ctx.activeDateISO,
        completed: true,
      });
      if (res.ok && res.updated) {
        const upd = res.updated as { title: string };
        return {
          message: `Tuyệt vời! Em đã đánh dấu hoàn thành **${upd.title}** rồi nhé 🎉`,
          action_taken: ctx.actionTaken,
          tasks_mutated: ctx.tasksMutated,
          profile_mutated: ctx.profileMutated,
          executed_tools: ctx.executedTools,
          targetDate: ctx.targetDate,
          quickActions: ['Tóm tắt lịch hôm nay'],
        };
      }
    }
  }

  // 5) Explicit schedule creation with time (excluding questions)
  const hasTimePattern = /\b\d{1,2}\s*(h|g|:|giờ)\b/i.test(trimmed);
  const looksLikeQuestion =
    trimmed.includes('?') ||
    /\b(có việc gì|có lịch gì|có rảnh|đủ không|có nên|mấy giờ|làm sao|tại sao|thế nào|gợi ý|tư vấn|hỏi|tóm tắt)\b/i.test(
      trimmed
    );
  const hasExplicitScheduleVerb =
    /\b(thêm|tạo|đặt lịch|lên lịch|nhắc|xếp lịch|ghi lịch)\b/i.test(trimmed);

  if (hasTimePattern && (!looksLikeQuestion || hasExplicitScheduleVerb)) {
    const parsed = parseFallbackSchedule(trimmed, ctx.activeDateISO);
    const createdLines: string[] = [];
    for (const seed of parsed.tasks) {
      const res = await executeNaviTool(ctx, 'add_new_task', {
        title: seed.title,
        time: seed.startTime,
        date: seed.date,
        durationMinutes: seed.durationMinutes,
        categoryId: seed.category,
      });
      if (res.ok) {
        createdLines.push(`• **${seed.startTime}** — ${seed.title}`);
      }
    }
    if (createdLines.length > 0) {
      return {
        message: `Em đã thêm ngay vào lịch trình ngày ${ctx.targetDate}:\n${createdLines.join('\n')}`,
        action_taken: ctx.actionTaken,
        tasks_mutated: ctx.tasksMutated,
        profile_mutated: ctx.profileMutated,
        executed_tools: ctx.executedTools,
        targetDate: ctx.targetDate,
        quickActions: ['Tóm tắt lịch hôm nay', 'Đánh dấu hoàn thành các việc từ sáng tới giờ'],
      };
    }
  }

  // 6) General Q&A fallback
  const fb = buildFallbackChatReply(trimmed, dayTasks);
  return {
    message: fb.reply,
    action_taken: false,
    tasks_mutated: false,
    profile_mutated: false,
    executed_tools: [],
    targetDate: ctx.targetDate,
    quickActions: fb.quickActions,
  };
}

/**
 * Main Agentic Copilot Entry Point:
 * - Injects real-time Server clock (`currentTime`) to eliminate AI "Time Blindness".
 * - Enforces Chain-of-Thought 3-step Bulk Execution (`get_today_schedule` -> filter -> `bulk_update_tasks`).
 * - Executes OpenAI Function Calling Loop (up to 6 rounds) with direct PostgreSQL tools,
 *   or falls back to the Time-Aware Offline Agentic Executor.
 */
export async function runNaviAgent(params: {
  userId: string;
  message: string;
  activeDateISO: string;
  history?: AgentChatHistoryItem[];
}): Promise<NaviAgentResult> {
  const { userId, message, activeDateISO, history = [] } = params;
  const targetDate = activeDateISO || getTodayISO();
  const currentTime = getCurrentServerTimeHHMM();

  const ctx: ToolExecutionContext = {
    userId,
    activeDateISO: targetDate,
    currentTime,
    actionTaken: false,
    tasksMutated: false,
    profileMutated: false,
    executedTools: [],
    targetDate,
  };

  const [dayTasks, { categories }] = await Promise.all([
    getProjectedTasks(userId, targetDate, targetDate),
    getUserPreferencesAndCategories(userId),
  ]);

  if (!openaiClient) {
    return runOfflineAgentFallback(ctx, message, dayTasks);
  }

  const categoryContext = categories
    .map(
      (c) =>
        `- id="${c.id}" | name="${c.name}" | color=${c.color} | blueprint=${c.aiTemplate}`
    )
    .join('\n');

  const systemPrompt = `Bạn là **Navi**, Agentic Copilot thông minh, thân thiện của ứng dụng DayFlow.
Hôm nay là: ${getTodayISO()}.
Hiện tại đang là ${currentTime}. Khi người dùng nói 'tới giờ', 'đến giờ', 'bây giờ', 'sáng nay', 'chiều nay', 'tối nay', hãy dùng mốc thời gian ${currentTime} làm chuẩn để tính toán.
Ngày người dùng đang xem trên màn hình là: ${targetDate}.

Danh mục hiện có của người dùng:
${categoryContext}

QUY TẮC THỰC THI:
1. Nếu người dùng yêu cầu thay đổi nhiều công việc cùng lúc dựa trên thời gian (VD: 'Đánh dấu xong các việc từ sáng đến giờ', 'Hoàn thành hết việc sáng nay', 'Dời các việc chiều nay lùi 30 phút'):
   - BƯỚC 1: BẮT BUỘC gọi \`get_today_schedule\` để lấy danh sách toàn bộ công việc và ID của chúng.
   - BƯỚC 2: Phân tích danh sách vừa lấy, lọc ra các công việc (ID) thỏa mãn điều kiện thời gian của người dùng (so sánh \`startTime\` với thời gian hiện tại ${currentTime}; quy ước: "từ sáng tới giờ" là \`startTime <= ${currentTime}\`, sáng là \`00:00-11:59\`, chiều là \`12:00-17:59\`, tối là \`18:00-23:59\`).
   - BƯỚC 3: Gọi \`bulk_update_tasks\` truyền vào danh sách các ID đó để thực thi trong 1 lần duy nhất. KHÔNG gọi \`update_task\` nhiều lần.
2. Khi người dùng CHỈ HỎI thông tin (VD: "Hôm nay có lịch gì?", "8h tôi có rảnh không?"), CHỈ gọi \`get_today_schedule\` rồi trả lời trực tiếp — TUYỆT ĐỐI KHÔNG tự ý gọi \`add_new_task\`.
3. Với lịch lặp hàng tuần (\`recurrenceRule: "weekly"\`), luôn giữ mặc định \`updateType: "this_event_only"\` / \`deleteType: "this_event_only"\` trừ khi người dùng nói rõ áp dụng cho các tuần sau, để bảo toàn lịch sử quá khứ.
4. Sau khi các tools chạy xong, đúc kết câu trả lời tiếng Việt tự nhiên, ngắn gọn, liệt kê rõ những việc đã cập nhật (có thể dùng **in đậm** cho giờ và tên việc).`;

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6).map((h) => ({
      role: h.role,
      content: h.content,
    })),
    { role: 'user', content: message.trim() },
  ];

  try {
    const MAX_ROUNDS = 6;

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const completion = await openaiClient.chat.completions.create({
        model: modelName,
        messages,
        tools: NAVI_AGENT_TOOLS,
        tool_choice: 'auto',
        temperature: 0.3,
      });

      const assistantMsg = completion.choices[0]?.message;
      if (!assistantMsg) break;

      const toolCalls = assistantMsg.tool_calls;

      if (!toolCalls || toolCalls.length === 0) {
        const finalText =
          assistantMsg.content?.trim() ||
          'Em đã hoàn tất yêu cầu của bạn rồi nhé ✨';
        return {
          message: finalText,
          action_taken: ctx.actionTaken,
          tasks_mutated: ctx.tasksMutated,
          profile_mutated: ctx.profileMutated,
          executed_tools: ctx.executedTools,
          targetDate: ctx.targetDate,
          quickActions: ctx.actionTaken
            ? ['Tóm tắt lịch hôm nay', 'Còn việc nào chưa xong?']
            : ['Đánh dấu xong các việc từ sáng tới giờ', 'Tóm tắt lịch hôm nay'],
        };
      }

      messages.push(assistantMsg);

      for (const tc of toolCalls) {
        if (tc.type !== 'function') continue;

        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = tc.function.arguments
            ? (JSON.parse(tc.function.arguments) as Record<string, unknown>)
            : {};
        } catch {
          parsedArgs = {};
        }

        let toolOutput: Record<string, unknown>;
        try {
          toolOutput = await executeNaviTool(ctx, tc.function.name, parsedArgs);
        } catch (toolErr) {
          toolOutput = {
            ok: false,
            error: (toolErr as Error).message || 'Lỗi khi thực thi công cụ.',
          };
        }

        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(toolOutput),
        });
      }
    }

    return {
      message: 'Em đã thực hiện xong các thao tác bạn yêu cầu rồi nhé ✨',
      action_taken: ctx.actionTaken,
      tasks_mutated: ctx.tasksMutated,
      profile_mutated: ctx.profileMutated,
      executed_tools: ctx.executedTools,
      targetDate: ctx.targetDate,
      quickActions: ['Tóm tắt lịch hôm nay'],
    };
  } catch (err) {
    console.warn('[Navi Agent] OpenAI tool-calling fallback:', (err as Error).message);
    return runOfflineAgentFallback(ctx, message, dayTasks);
  }
}
