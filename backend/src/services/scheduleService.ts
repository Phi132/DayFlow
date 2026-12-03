import { query } from '../config/db';
import {
  NaviExpansion,
  RecurrenceRule,
  RecurrenceUpdateType,
  TaskCategory,
  TaskDTO,
} from '../types';
import { buildFallbackExpansion, getTodayISO } from './naviFallback';

interface TaskRow {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string | null;
  time: string;
  duration_minutes: number;
  title: string;
  category: TaskCategory;
  status: 'pending' | 'completed';
  notes: string | null;
  recurrence_rule: RecurrenceRule;
  navi_variant: number;
  ai_details: NaviExpansion;
  created_at: Date;
}

interface ExceptionRow {
  id: string;
  task_id: string;
  exception_date: string;
  is_cancelled: boolean;
  override_task_id: string | null;
  completed_override: boolean | null;
}

// ============================================================================
// DATE HELPERS (Timezone-safe YYYY-MM-DD arithmetic)
// ============================================================================

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatUTCDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const dt = parseISODate(baseISO);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUTCDate(dt);
}

function diffDaysISO(aISO: string, bISO: string): number {
  const ms = parseISODate(aISO).getTime() - parseISODate(bISO).getTime();
  return Math.round(ms / 86400000);
}

function rowToProjectedDTO(
  row: TaskRow,
  occurrenceDate: string,
  completedOverride?: boolean | null
): TaskDTO {
  const completed =
    completedOverride !== undefined && completedOverride !== null
      ? completedOverride
      : row.status === 'completed';

  return {
    id: row.id,
    occurrenceKey: `${row.id}::${occurrenceDate}`,
    date: occurrenceDate,
    startDate: row.start_date,
    endDate: row.end_date,
    startTime: row.time,
    durationMinutes: row.duration_minutes,
    title: row.title,
    category: row.category,
    completed,
    notes: row.notes || undefined,
    recurrenceRule: row.recurrence_rule || 'none',
    naviVariant: row.navi_variant,
    naviExpansion: row.ai_details,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

// ============================================================================
// 1. PROJECTED GET TASKS (Google Calendar-style Series + Exceptions)
// ============================================================================

export async function getProjectedTasks(
  userId: string,
  fromISO: string,
  toISO: string
): Promise<TaskDTO[]> {
  // Fetch all single tasks within [from, to] AND all weekly recurring series overlapping [from, to]
  const tasksRes = await query<TaskRow>(
    `SELECT
       id,
       user_id,
       TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
       CASE WHEN end_date IS NULL THEN NULL ELSE TO_CHAR(end_date, 'YYYY-MM-DD') END AS end_date,
       time,
       duration_minutes,
       title,
       category,
       status,
       notes,
       recurrence_rule,
       navi_variant,
       ai_details,
       created_at
     FROM tasks
     WHERE user_id = $1
       AND (
         (recurrence_rule = 'none' AND start_date BETWEEN $2::date AND $3::date)
         OR
         (recurrence_rule = 'weekly' AND start_date <= $3::date AND (end_date IS NULL OR end_date >= $2::date))
       )
     ORDER BY time ASC, created_at ASC`,
    [userId, fromISO, toISO]
  );

  const rows = tasksRes.rows;
  if (rows.length === 0) return [];

  const taskIds = rows.map((r) => r.id);

  const excRes = await query<ExceptionRow>(
    `SELECT
       id,
       task_id,
       TO_CHAR(exception_date, 'YYYY-MM-DD') AS exception_date,
       is_cancelled,
       override_task_id,
       completed_override
     FROM task_exceptions
     WHERE task_id = ANY($1::uuid[])
       AND exception_date BETWEEN $2::date AND $3::date`,
    [taskIds, fromISO, toISO]
  );

  // Build lookup map: `${task_id}::${exception_date}` -> ExceptionRow
  const exceptionMap = new Map<string, ExceptionRow>();
  for (const ex of excRes.rows) {
    exceptionMap.set(`${ex.task_id}::${ex.exception_date}`, ex);
  }

  const projected: TaskDTO[] = [];

  for (const row of rows) {
    if (row.recurrence_rule === 'none') {
      const ex = exceptionMap.get(`${row.id}::${row.start_date}`);
      if (ex?.is_cancelled) continue;
      projected.push(
        rowToProjectedDTO(row, row.start_date, ex?.completed_override)
      );
      continue;
    }

    // Weekly recurring series projection
    const effectiveStart = row.start_date > fromISO ? row.start_date : fromISO;
    const effectiveEnd =
      row.end_date && row.end_date < toISO ? row.end_date : toISO;

    if (effectiveStart > effectiveEnd) continue;

    // Align cursor to the first date >= effectiveStart matching start_date's weekday
    const delta = diffDaysISO(effectiveStart, row.start_date);
    const mod = ((delta % 7) + 7) % 7;
    const alignOffset = mod === 0 ? 0 : 7 - mod;
    let cursor = addDaysISO(effectiveStart, alignOffset);

    while (cursor <= effectiveEnd) {
      const ex = exceptionMap.get(`${row.id}::${cursor}`);
      if (!ex?.is_cancelled) {
        projected.push(rowToProjectedDTO(row, cursor, ex?.completed_override));
      }
      cursor = addDaysISO(cursor, 7);
    }
  }

  // Sort chronologically by projected date + time
  projected.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startTime.localeCompare(b.startTime);
  });

  return projected;
}

// ============================================================================
// 2. CREATE TASK (Single or Infinite Weekly Series)
// ============================================================================

export async function createTaskInDB(payload: {
  userId: string;
  date: string;
  endDate?: string | null;
  startTime: string;
  durationMinutes: number;
  title: string;
  category: TaskCategory;
  notes?: string;
  status?: 'pending' | 'completed';
  recurrenceRule?: RecurrenceRule;
  naviVariant?: number;
  aiDetails: NaviExpansion;
}): Promise<TaskDTO> {
  const rule: RecurrenceRule =
    payload.recurrenceRule === 'weekly' ? 'weekly' : 'none';
  const endDate = rule === 'weekly' ? payload.endDate ?? null : payload.date;

  const inserted = await query<TaskRow>(
    `INSERT INTO tasks (
       user_id, start_date, end_date, time, duration_minutes, title, category, status, notes, recurrence_rule, navi_variant, ai_details
     )
     VALUES ($1, $2::date, $3::date, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
     RETURNING
       id,
       user_id,
       TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
       CASE WHEN end_date IS NULL THEN NULL ELSE TO_CHAR(end_date, 'YYYY-MM-DD') END AS end_date,
       time,
       duration_minutes,
       title,
       category,
       status,
       notes,
       recurrence_rule,
       navi_variant,
       ai_details,
       created_at`,
    [
      payload.userId,
      payload.date,
      endDate,
      payload.startTime,
      payload.durationMinutes,
      payload.title,
      payload.category,
      payload.status || 'pending',
      payload.notes || null,
      rule,
      payload.naviVariant ?? 0,
      JSON.stringify(payload.aiDetails),
    ]
  );

  return rowToProjectedDTO(inserted.rows[0], payload.date);
}

// ============================================================================
// 3. HISTORY-PRESERVING SPLIT UPDATE (this_and_future | this_event_only)
// ============================================================================

export async function updateTaskWithRecurrence(params: {
  userId: string;
  taskId: string;
  occurrenceDate?: string;
  updateType?: RecurrenceUpdateType;
  updates: {
    title?: string;
    date?: string;
    startTime?: string;
    durationMinutes?: number;
    category?: TaskCategory;
    notes?: string | null;
    recurrenceRule?: RecurrenceRule;
    aiDetails?: NaviExpansion;
    naviVariant?: number;
  };
}): Promise<TaskDTO | null> {
  const { userId, taskId, updates } = params;

  const existingRes = await query<TaskRow>(
    `SELECT
       id, user_id,
       TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
       CASE WHEN end_date IS NULL THEN NULL ELSE TO_CHAR(end_date, 'YYYY-MM-DD') END AS end_date,
       time, duration_minutes, title, category, status, notes,
       recurrence_rule, navi_variant, ai_details, created_at
     FROM tasks
     WHERE id = $1 AND user_id = $2`,
    [taskId, userId]
  );

  const current = existingRes.rows[0];
  if (!current) return null;

  const occDate = params.occurrenceDate || updates.date || current.start_date;
  const nextTitle = updates.title?.trim() || current.title;
  const nextTime = updates.startTime || current.time;
  const nextDuration =
    updates.durationMinutes !== undefined
      ? Number(updates.durationMinutes)
      : current.duration_minutes;
  const nextCategory = updates.category || current.category;
  const nextNotes =
    updates.notes !== undefined ? updates.notes : current.notes;
  const nextAiDetails = updates.aiDetails || current.ai_details;
  const nextVariant =
    updates.naviVariant !== undefined
      ? updates.naviVariant
      : current.navi_variant;

  // CASE 1: Non-recurring single event -> update in-place
  if (current.recurrence_rule === 'none') {
    const nextRule: RecurrenceRule =
      updates.recurrenceRule ?? current.recurrence_rule;
    const nextStartDate = updates.date || current.start_date;
    const nextEndDate = nextRule === 'weekly' ? null : nextStartDate;

    const updated = await query<TaskRow>(
      `UPDATE tasks
       SET start_date = $1::date,
           end_date = $2::date,
           time = $3,
           duration_minutes = $4,
           title = $5,
           category = $6,
           notes = $7,
           recurrence_rule = $8,
           navi_variant = $9,
           ai_details = $10::jsonb
       WHERE id = $11 AND user_id = $12
       RETURNING
         id, user_id,
         TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
         CASE WHEN end_date IS NULL THEN NULL ELSE TO_CHAR(end_date, 'YYYY-MM-DD') END AS end_date,
         time, duration_minutes, title, category, status, notes,
         recurrence_rule, navi_variant, ai_details, created_at`,
      [
        nextStartDate,
        nextEndDate,
        nextTime,
        nextDuration,
        nextTitle,
        nextCategory,
        nextNotes,
        nextRule,
        nextVariant,
        JSON.stringify(nextAiDetails),
        taskId,
        userId,
      ]
    );
    return rowToProjectedDTO(updated.rows[0], nextStartDate);
  }

  // CASE 2: Recurring Weekly Series
  const mode: RecurrenceUpdateType = params.updateType || 'this_event_only';

  // 2A. THIS EVENT ONLY -> Reuse existing override task if present, otherwise cancel occurrence & create standalone override
  if (mode === 'this_event_only') {
    const overrideDate = updates.date || occDate;

    const existingExc = await query<{ override_task_id: string | null }>(
      `SELECT override_task_id FROM task_exceptions WHERE task_id = $1 AND exception_date = $2::date`,
      [current.id, occDate]
    );
    const existingOverrideId = existingExc.rows[0]?.override_task_id;

    if (existingOverrideId) {
      const updatedOverride = await query<TaskRow>(
        `UPDATE tasks
         SET start_date = $1::date,
             end_date = $1::date,
             time = $2,
             duration_minutes = $3,
             title = $4,
             category = $5,
             notes = $6,
             navi_variant = $7,
             ai_details = $8::jsonb
         WHERE id = $9 AND user_id = $10
         RETURNING
           id, user_id,
           TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
           CASE WHEN end_date IS NULL THEN NULL ELSE TO_CHAR(end_date, 'YYYY-MM-DD') END AS end_date,
           time, duration_minutes, title, category, status, notes,
           recurrence_rule, navi_variant, ai_details, created_at`,
        [
          overrideDate,
          nextTime,
          nextDuration,
          nextTitle,
          nextCategory,
          nextNotes,
          nextVariant,
          JSON.stringify(nextAiDetails),
          existingOverrideId,
          userId,
        ]
      );

      if (updatedOverride.rows[0]) {
        return rowToProjectedDTO(updatedOverride.rows[0], overrideDate);
      }
    }

    const overrideTask = await createTaskInDB({
      userId,
      date: overrideDate,
      endDate: overrideDate,
      startTime: nextTime,
      durationMinutes: nextDuration,
      title: nextTitle,
      category: nextCategory,
      notes: nextNotes || undefined,
      status: current.status,
      recurrenceRule: 'none',
      naviVariant: nextVariant,
      aiDetails: nextAiDetails,
    });

    await query(
      `INSERT INTO task_exceptions (task_id, exception_date, is_cancelled, override_task_id)
       VALUES ($1, $2::date, true, $3)
       ON CONFLICT (task_id, exception_date)
       DO UPDATE SET is_cancelled = true, override_task_id = EXCLUDED.override_task_id`,
      [current.id, occDate, overrideTask.id]
    );

    return overrideTask;
  }

  // 2B. THIS AND FUTURE -> Split series to preserve past history!
  // If editing from the very first day of the series, update in-place
  if (occDate <= current.start_date) {
    const nextStart = updates.date || current.start_date;
    const nextRule = updates.recurrenceRule ?? 'weekly';
    const nextEnd = nextRule === 'weekly' ? current.end_date : nextStart;

    const updated = await query<TaskRow>(
      `UPDATE tasks
       SET start_date = $1::date,
           end_date = $2::date,
           time = $3,
           duration_minutes = $4,
           title = $5,
           category = $6,
           notes = $7,
           recurrence_rule = $8,
           navi_variant = $9,
           ai_details = $10::jsonb
       WHERE id = $11 AND user_id = $12
       RETURNING
         id, user_id,
         TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
         CASE WHEN end_date IS NULL THEN NULL ELSE TO_CHAR(end_date, 'YYYY-MM-DD') END AS end_date,
         time, duration_minutes, title, category, status, notes,
         recurrence_rule, navi_variant, ai_details, created_at`,
      [
        nextStart,
        nextEnd,
        nextTime,
        nextDuration,
        nextTitle,
        nextCategory,
        nextNotes,
        nextRule,
        nextVariant,
        JSON.stringify(nextAiDetails),
        taskId,
        userId,
      ]
    );
    return rowToProjectedDTO(updated.rows[0], nextStart);
  }

  // Otherwise: Close original series at yesterday -> preserve all past weeks intact!
  const yesterday = addDaysISO(occDate, -1);
  await query(
    `UPDATE tasks SET end_date = $1::date WHERE id = $2 AND user_id = $3`,
    [yesterday, current.id, userId]
  );

  // Create new series starting from occurrenceDate (or newly chosen date) -> end_date = current.end_date (usually NULL = infinite)
  const newSeriesStart = updates.date || occDate;
  const newRule: RecurrenceRule = updates.recurrenceRule ?? 'weekly';

  const newSeries = await createTaskInDB({
    userId,
    date: newSeriesStart,
    endDate: newRule === 'weekly' ? current.end_date : newSeriesStart,
    startTime: nextTime,
    durationMinutes: nextDuration,
    title: nextTitle,
    category: nextCategory,
    notes: nextNotes || undefined,
    status: 'pending',
    recurrenceRule: newRule,
    naviVariant: nextVariant,
    aiDetails: nextAiDetails,
  });

  // Migrate any future exceptions (>= occDate) from old series to the new series
  await query(
    `UPDATE task_exceptions
     SET task_id = $1
     WHERE task_id = $2 AND exception_date >= $3::date`,
    [newSeries.id, current.id, occDate]
  );

  return newSeries;
}

// ============================================================================
// 4. DELETE WITH RECURRENCE AWARENESS
// ============================================================================

export async function deleteTaskWithRecurrence(params: {
  userId: string;
  taskId: string;
  occurrenceDate?: string;
  deleteType?: RecurrenceUpdateType;
}): Promise<boolean> {
  const { userId, taskId, occurrenceDate, deleteType } = params;

  const existingRes = await query<{
    id: string;
    start_date: string;
    recurrence_rule: RecurrenceRule;
  }>(
    `SELECT id, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date, recurrence_rule
     FROM tasks WHERE id = $1 AND user_id = $2`,
    [taskId, userId]
  );

  const current = existingRes.rows[0];
  if (!current) return false;

  if (current.recurrence_rule === 'none' || !occurrenceDate) {
    await query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [
      taskId,
      userId,
    ]);
    return true;
  }

  const mode: RecurrenceUpdateType = deleteType || 'this_event_only';

  if (mode === 'this_event_only') {
    await query(
      `INSERT INTO task_exceptions (task_id, exception_date, is_cancelled)
       VALUES ($1, $2::date, true)
       ON CONFLICT (task_id, exception_date)
       DO UPDATE SET is_cancelled = true`,
      [taskId, occurrenceDate]
    );
    return true;
  }

  // this_and_future
  if (occurrenceDate <= current.start_date) {
    await query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [
      taskId,
      userId,
    ]);
  } else {
    const yesterday = addDaysISO(occurrenceDate, -1);
    await query(
      `UPDATE tasks SET end_date = $1::date WHERE id = $2 AND user_id = $3`,
      [yesterday, taskId, userId]
    );
  }
  return true;
}

// ============================================================================
// 5. TOGGLE COMPLETION (Per-occurrence for weekly series!)
// ============================================================================

export async function toggleTaskOccurrenceCompletion(params: {
  userId: string;
  taskId: string;
  occurrenceDate?: string;
}): Promise<{ completed: boolean } | null> {
  const { userId, taskId, occurrenceDate } = params;

  const existingRes = await query<{
    id: string;
    status: 'pending' | 'completed';
    recurrence_rule: RecurrenceRule;
    start_date: string;
  }>(
    `SELECT id, status, recurrence_rule, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date
     FROM tasks WHERE id = $1 AND user_id = $2`,
    [taskId, userId]
  );

  const current = existingRes.rows[0];
  if (!current) return null;

  // Single event -> toggle status column directly
  if (current.recurrence_rule === 'none' || !occurrenceDate) {
    const nextStatus = current.status === 'completed' ? 'pending' : 'completed';
    await query('UPDATE tasks SET status = $1 WHERE id = $2 AND user_id = $3', [
      nextStatus,
      taskId,
      userId,
    ]);
    return { completed: nextStatus === 'completed' };
  }

  // Weekly series -> store per-day completion in task_exceptions without touching future weeks!
  const exRes = await query<{ completed_override: boolean | null }>(
    `SELECT completed_override FROM task_exceptions WHERE task_id = $1 AND exception_date = $2::date`,
    [taskId, occurrenceDate]
  );

  const prevCompleted =
    exRes.rows[0]?.completed_override ?? current.status === 'completed';
  const nextCompleted = !prevCompleted;

  await query(
    `INSERT INTO task_exceptions (task_id, exception_date, is_cancelled, completed_override)
     VALUES ($1, $2::date, false, $3)
     ON CONFLICT (task_id, exception_date)
     DO UPDATE SET completed_override = EXCLUDED.completed_override`,
    [taskId, occurrenceDate, nextCompleted]
  );

  return { completed: nextCompleted };
}

// ============================================================================
// 6. STARTER SCHEDULE FOR NEW REGISTERED USERS
// ============================================================================

export async function seedStarterTasksForNewUser(userId: string): Promise<void> {
  const today = getTodayISO();
  const starterItems: Array<{
    title: string;
    startTime: string;
    durationMinutes: number;
    category: TaskCategory;
    notes: string;
  }> = [
    {
      title: 'Vệ sinh cá nhân & Khởi động',
      startTime: '06:30',
      durationMinutes: 30,
      category: 'work',
      notes: 'Uống nước ấm, đón nắng và sẵn sàng ngày mới',
    },
    {
      title: 'Ăn sáng lành mạnh',
      startTime: '07:00',
      durationMinutes: 30,
      category: 'diet',
      notes: 'Bổ sung protein & tinh bột chậm',
    },
    {
      title: 'Đi làm — Phiên Deep Work',
      startTime: '08:30',
      durationMinutes: 570,
      category: 'work',
      notes: 'Tập trung 3 đầu việc quan trọng nhất',
    },
    {
      title: 'Tập thể dục — Giáo án xoay vòng',
      startTime: '19:30',
      durationMinutes: 50,
      category: 'health',
      notes: 'Giáo án 7 ngày xoay vòng từ Navi',
    },
    {
      title: 'Học tập & Giải trí buổi tối',
      startTime: '20:30',
      durationMinutes: 60,
      category: 'study',
      notes: 'Pomodoro 45 phút cân bằng',
    },
  ];

  for (const item of starterItems) {
    const aiDetails = buildFallbackExpansion(
      item.title,
      item.category,
      item.startTime,
      today,
      0
    );
    await createTaskInDB({
      userId,
      date: today,
      endDate: null,
      startTime: item.startTime,
      durationMinutes: item.durationMinutes,
      title: item.title,
      category: item.category,
      notes: item.notes,
      recurrenceRule: 'weekly',
      naviVariant: 0,
      aiDetails,
    });
  }
}
