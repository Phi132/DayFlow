import { Response } from 'express';
import { AuthRequest, TaskCategory, TaskDTO } from '../types';
import {
  AgentChatHistoryItem,
  generateNaviExpansionAI,
  parseScheduleWithAI,
  runNaviAgent,
} from '../services/naviService';
import { createTaskInDB } from '../services/scheduleService';
import { getTodayISO } from '../services/naviFallback';

/**
 * On-Demand AI Auto-fill Preview ("🪄 Nhờ Navi điền giúp"):
 * Generates structured JSON according to the category's AI Blueprint without mutating DB,
 * so the user can review and edit inside DynamicBlueprintForm before clicking Save.
 */
export async function generateBlueprintPreview(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { title, category, startTime, date, variant } = req.body as {
      title?: string;
      category?: TaskCategory;
      startTime?: string;
      date?: string;
      variant?: number;
    };

    const safeTitle = title?.trim() || 'Hoạt động trong ngày';
    const safeCategory = category?.trim() || 'work';
    const safeTime = startTime || '08:00';
    const safeDate = date || getTodayISO();
    const safeVariant = typeof variant === 'number' ? variant : 0;

    const aiDetails = await generateNaviExpansionAI(
      safeTitle,
      safeCategory,
      safeTime,
      safeDate,
      safeVariant,
      userId
    );

    res.json({ aiDetails });
  } catch (err) {
    console.error('[Navi generateBlueprintPreview Error]:', err);
    res.status(500).json({ error: 'Navi chưa thể tạo gợi ý lúc này.' });
  }
}

export async function parseNlpSchedule(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { input, activeDate } = req.body as {
      input?: string;
      activeDate?: string;
    };

    if (!input?.trim()) {
      res.status(400).json({ error: 'Vui lòng nhập yêu cầu cho Navi.' });
      return;
    }

    const parsed = await parseScheduleWithAI(input, activeDate || getTodayISO());

    const createdTasks: TaskDTO[] = [];
    for (let i = 0; i < parsed.tasks.length; i++) {
      const seed = parsed.tasks[i];
      const aiDetails = await generateNaviExpansionAI(
        seed.title,
        seed.category,
        seed.startTime,
        seed.date,
        i,
        userId
      );

      const saved = await createTaskInDB({
        userId,
        date: seed.date,
        endDate: seed.date,
        startTime: seed.startTime,
        durationMinutes: seed.durationMinutes,
        title: seed.title,
        category: seed.category,
        recurrenceRule: 'none',
        naviVariant: i,
        aiDetails,
      });
      createdTasks.push(saved);
    }

    res.status(201).json({
      tasks: createdTasks,
      targetDate: parsed.targetDate,
      summary: parsed.summary,
    });
  } catch (err) {
    console.error('[Navi parseNlpSchedule Error]:', err);
    res.status(500).json({ error: 'Navi gặp lỗi khi bóc tách lịch trình.' });
  }
}

/**
 * POST /api/navi/chat — Agentic Copilot Endpoint
 * Returns `{ message, action_taken, ... }` so Frontend auto-refreshes affected stores.
 */
export async function chatWithNavi(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { message, activeDate, history } = req.body as {
      message?: string;
      activeDate?: string;
      history?: AgentChatHistoryItem[];
    };

    if (!message?.trim()) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung tin nhắn.' });
      return;
    }

    const sanitizedHistory: AgentChatHistoryItem[] = Array.isArray(history)
      ? history
          .filter(
            (h) =>
              h &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.content === 'string' &&
              h.content.trim().length > 0
          )
          .slice(-6)
      : [];

    const agentResult = await runNaviAgent({
      userId,
      message: message.trim(),
      activeDateISO: activeDate || getTodayISO(),
      history: sanitizedHistory,
    });

    res.json({
      message: agentResult.message,
      reply: agentResult.message,
      action_taken: agentResult.action_taken,
      tasks_mutated: agentResult.tasks_mutated,
      profile_mutated: agentResult.profile_mutated,
      executed_tools: agentResult.executed_tools,
      targetDate: agentResult.targetDate,
      quickActions: agentResult.quickActions,
    });
  } catch (err) {
    console.error('[Navi chatWithNavi Error]:', err);
    res
      .status(500)
      .json({ error: 'Navi đang bận, bạn thử nhắn lại sau giây lát nhé.' });
  }
}
