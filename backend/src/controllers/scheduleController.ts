import { Response } from 'express';
import { query } from '../config/db';
import {
  AuthRequest,
  NaviExpansion,
  RecurrenceRule,
  RecurrenceUpdateType,
  TaskCategory,
} from '../types';
import {
  addDaysISO,
  createTaskInDB,
  deleteTaskWithRecurrence,
  getProjectedTasks,
  toggleTaskOccurrenceCompletion,
  updateTaskWithRecurrence,
} from '../services/scheduleService';
import { generateNaviExpansionAI } from '../services/naviService';
import { getTodayISO } from '../services/naviFallback';

/**
 * Check whether user manually provided non-empty structured ai_details.
 * If empty/null, Backend will auto-fallback to Navi AI generator.
 */
function hasManualAiDetails(raw: unknown): raw is NaviExpansion {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.items)) {
    const valid = obj.items.filter(
      (i) => i && typeof (i as { label?: string }).label === 'string' && (i as { label: string }).label.trim()
    );
    if (valid.length > 0) return true;
  }

  if (Array.isArray(obj.checklist)) {
    const valid = obj.checklist.filter((s) => typeof s === 'string' && s.trim());
    if (valid.length > 0) return true;
  }

  if (Array.isArray(obj.exercises)) {
    const valid = obj.exercises.filter(
      (e) => e && typeof (e as { name?: string }).name === 'string' && (e as { name: string }).name.trim()
    );
    if (valid.length > 0) return true;
  }

  if (Array.isArray(obj.weeklyPlan) && obj.weeklyPlan.length > 0) {
    return true;
  }

  if (
    (typeof obj.mealName === 'string' && obj.mealName.trim()) ||
    (Array.isArray(obj.ingredients) &&
      obj.ingredients.some((i) => typeof i === 'string' && i.trim()))
  ) {
    return true;
  }

  if (Array.isArray(obj.blocks)) {
    const valid = obj.blocks.filter(
      (b) =>
        b &&
        ((typeof (b as { phase?: string }).phase === 'string' &&
          (b as { phase: string }).phase.trim()) ||
          (typeof (b as { description?: string }).description === 'string' &&
            (b as { description: string }).description.trim()))
    );
    if (valid.length > 0) return true;
  }

  if (Array.isArray(obj.segments) && obj.segments.length > 0) {
    return true;
  }

  if (typeof obj.content === 'string' && obj.content.trim()) {
    return true;
  }

  return false;
}

/**
 * Sanitize user-entered aiDetails before saving to PostgreSQL JSONB
 */
function sanitizeManualAiDetails(raw: NaviExpansion): NaviExpansion {
  const obj = { ...(raw as Record<string, unknown>) };

  if (Array.isArray(obj.items)) {
    obj.items = obj.items
      .map((i) => ({
        label: String((i as { label?: string }).label || '').trim(),
        checked: Boolean((i as { checked?: boolean }).checked),
      }))
      .filter((i) => i.label.length > 0);
  }

  if (Array.isArray(obj.exercises)) {
    obj.exercises = obj.exercises
      .map((e) => ({
        name: String((e as { name?: string }).name || '').trim(),
        sets: Number((e as { sets?: number }).sets) || 3,
        reps: String((e as { reps?: string }).reps || '10 reps').trim(),
        rest: String((e as { rest?: string }).rest || '60s').trim(),
      }))
      .filter((e) => e.name.length > 0);
  }

  if (Array.isArray(obj.ingredients)) {
    obj.ingredients = obj.ingredients
      .map((s) => String(s || '').trim())
      .filter((s) => s.length > 0);
  }

  if (Array.isArray(obj.blocks)) {
    obj.blocks = obj.blocks
      .map((b, idx) => ({
        id: String((b as { id?: string }).id || `blk-${idx}`),
        phase: String((b as { phase?: string }).phase || `Chặng ${idx + 1}`).trim(),
        durationMinutes: Number((b as { durationMinutes?: number }).durationMinutes) || 15,
        description: String((b as { description?: string }).description || '').trim(),
        technique: String((b as { technique?: string }).technique || 'Focus').trim(),
      }))
      .filter((b) => b.phase.length > 0 || b.description.length > 0);
  }

  return obj;
}

export async function listTasks(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const today = getTodayISO();
    const from =
      typeof req.query.from === 'string' && req.query.from
        ? req.query.from
        : addDaysISO(today, -21);
    const to =
      typeof req.query.to === 'string' && req.query.to
        ? req.query.to
        : addDaysISO(today, 35);

    const tasks = await getProjectedTasks(userId, from, to);
    res.json({ tasks, range: { from, to } });
  } catch (err) {
    console.error('[Schedule listTasks Error]:', err);
    res.status(500).json({ error: 'Không thể tải danh sách lịch trình.' });
  }
}

export async function createTask(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const {
      title,
      date,
      startTime,
      durationMinutes,
      category,
      notes,
      recurrenceRule,
      aiDetails: bodyAiDetails,
      ai_details: bodyAiDetailsSnake,
    } = req.body as {
      title?: string;
      date?: string;
      startTime?: string;
      durationMinutes?: number;
      category?: TaskCategory;
      notes?: string;
      recurrenceRule?: RecurrenceRule;
      aiDetails?: NaviExpansion;
      ai_details?: NaviExpansion;
    };

    if (!title?.trim() || !date || !startTime) {
      res.status(400).json({ error: 'Thiếu thông tin tên việc, ngày hoặc giờ.' });
      return;
    }

    const validCategory: TaskCategory =
      typeof category === 'string' && category.trim()
        ? category.trim().slice(0, 64)
        : 'work';

    const rule: RecurrenceRule = recurrenceRule === 'weekly' ? 'weekly' : 'none';

    const incomingManualDetails = bodyAiDetails ?? bodyAiDetailsSnake;

    // MANUAL-FIRST, AI-COPILOT:
    // If user typed structured details manually -> save directly without calling AI.
    // If left blank/empty -> auto-fallback to Navi AI generator based on title & category blueprint.
    const finalAiDetails: NaviExpansion = hasManualAiDetails(incomingManualDetails)
      ? sanitizeManualAiDetails(incomingManualDetails)
      : await generateNaviExpansionAI(
          title.trim(),
          validCategory,
          startTime,
          date,
          0,
          userId
        );

    const task = await createTaskInDB({
      userId,
      date,
      endDate: rule === 'weekly' ? null : date,
      startTime,
      durationMinutes: Number(durationMinutes) || 45,
      title: title.trim(),
      category: validCategory,
      notes,
      recurrenceRule: rule,
      naviVariant: 0,
      aiDetails: finalAiDetails,
    });

    res.status(201).json({ task });
  } catch (err) {
    console.error('[Schedule createTask Error]:', err);
    res.status(500).json({ error: 'Không thể tạo lịch trình mới.' });
  }
}

export async function updateTask(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const {
      title,
      date,
      startTime,
      durationMinutes,
      category,
      notes,
      recurrenceRule,
      occurrenceDate,
      updateType,
      aiDetails: bodyAiDetails,
      ai_details: bodyAiDetailsSnake,
    } = req.body as {
      title?: string;
      date?: string;
      startTime?: string;
      durationMinutes?: number;
      category?: TaskCategory;
      notes?: string;
      recurrenceRule?: RecurrenceRule;
      occurrenceDate?: string;
      updateType?: RecurrenceUpdateType;
      aiDetails?: NaviExpansion;
      ai_details?: NaviExpansion;
    };

    const existingRes = await query<{
      title: string;
      category: TaskCategory;
      time: string;
    }>('SELECT title, category, time FROM tasks WHERE id = $1 AND user_id = $2', [
      id,
      userId,
    ]);

    const current = existingRes.rows[0];
    if (!current) {
      res.status(404).json({ error: 'Không tìm thấy thẻ lịch trình.' });
      return;
    }

    const incomingManualDetails = bodyAiDetails ?? bodyAiDetailsSnake;

    let nextAiDetails: NaviExpansion | undefined;
    if (hasManualAiDetails(incomingManualDetails)) {
      nextAiDetails = sanitizeManualAiDetails(incomingManualDetails);
    } else if (category && category !== current.category) {
      nextAiDetails = await generateNaviExpansionAI(
        title?.trim() || current.title,
        category,
        startTime || current.time,
        date || occurrenceDate || getTodayISO(),
        0,
        userId
      );
    }

    const updatedTask = await updateTaskWithRecurrence({
      userId,
      taskId: id,
      occurrenceDate,
      updateType,
      updates: {
        title,
        date,
        startTime,
        durationMinutes,
        category,
        notes,
        recurrenceRule,
        aiDetails: nextAiDetails,
      },
    });

    if (!updatedTask) {
      res.status(404).json({ error: 'Không tìm thấy thẻ lịch trình.' });
      return;
    }

    res.json({ task: updatedTask });
  } catch (err) {
    console.error('[Schedule updateTask Error]:', err);
    res.status(500).json({ error: 'Không thể cập nhật lịch trình.' });
  }
}

export async function updateTaskAIDetails(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const { aiDetails, occurrenceDate, updateType } = req.body as {
      aiDetails?: NaviExpansion;
      occurrenceDate?: string;
      updateType?: RecurrenceUpdateType;
    };

    if (!aiDetails || typeof aiDetails !== 'object') {
      res.status(400).json({ error: 'Dữ liệu gợi ý Navi không hợp lệ.' });
      return;
    }

    const sanitized = sanitizeManualAiDetails(aiDetails);

    const updatedTask = await updateTaskWithRecurrence({
      userId,
      taskId: id,
      occurrenceDate,
      updateType,
      updates: { aiDetails: sanitized },
    });

    if (!updatedTask) {
      res.status(404).json({ error: 'Không tìm thấy thẻ lịch trình.' });
      return;
    }

    res.json({ task: updatedTask });
  } catch (err) {
    console.error('[Schedule updateTaskAIDetails Error]:', err);
    res.status(500).json({ error: 'Không thể lưu chỉnh sửa gợi ý Navi.' });
  }
}

export async function toggleTaskStatus(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const { occurrenceDate } = (req.body || {}) as { occurrenceDate?: string };

    const result = await toggleTaskOccurrenceCompletion({
      userId,
      taskId: id,
      occurrenceDate,
    });

    if (!result) {
      res.status(404).json({ error: 'Không tìm thấy thẻ lịch trình.' });
      return;
    }

    res.json({ completed: result.completed });
  } catch (err) {
    console.error('[Schedule toggleTaskStatus Error]:', err);
    res.status(500).json({ error: 'Không thể cập nhật trạng thái.' });
  }
}

export async function deleteTask(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const occurrenceDate =
      typeof req.query.occurrenceDate === 'string'
        ? req.query.occurrenceDate
        : undefined;
    const deleteType =
      req.query.deleteType === 'this_and_future' ||
      req.query.deleteType === 'this_event_only'
        ? (req.query.deleteType as RecurrenceUpdateType)
        : undefined;

    const ok = await deleteTaskWithRecurrence({
      userId,
      taskId: id,
      occurrenceDate,
      deleteType,
    });

    if (!ok) {
      res.status(404).json({ error: 'Không tìm thấy thẻ lịch trình.' });
      return;
    }

    res.json({ deletedId: id });
  } catch (err) {
    console.error('[Schedule deleteTask Error]:', err);
    res.status(500).json({ error: 'Không thể xóa thẻ lịch trình.' });
  }
}

export async function regenerateTaskAI(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const { occurrenceDate, updateType } = (req.body || {}) as {
      occurrenceDate?: string;
      updateType?: RecurrenceUpdateType;
    };

    const existingRes = await query<{
      id: string;
      start_date: string;
      time: string;
      title: string;
      category: TaskCategory;
      navi_variant: number;
    }>(
      `SELECT id, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              time, title, category, navi_variant
       FROM tasks
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    const task = existingRes.rows[0];
    if (!task) {
      res.status(404).json({ error: 'Không tìm thấy thẻ lịch trình.' });
      return;
    }

    const occDate = occurrenceDate || task.start_date;
    const nextVariant = (task.navi_variant || 0) + 1;
    const nextAiDetails = await generateNaviExpansionAI(
      task.title,
      task.category,
      task.time,
      occDate,
      nextVariant,
      userId
    );

    const updated = await updateTaskWithRecurrence({
      userId,
      taskId: id,
      occurrenceDate: occDate,
      updateType: updateType || 'this_event_only',
      updates: {
        naviVariant: nextVariant,
        aiDetails: nextAiDetails,
      },
    });

    res.json({ task: updated });
  } catch (err) {
    console.error('[Schedule regenerateTaskAI Error]:', err);
    res.status(500).json({ error: 'Navi không thể đổi gợi ý lúc này.' });
  }
}
