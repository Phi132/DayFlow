export type TaskCategory = string;
export type ThemeMode = 'light' | 'dark';
export type RecurrenceRule = 'none' | 'weekly';
export type RecurrenceUpdateType = 'this_and_future' | 'this_event_only';
export type AiTemplate = 'checklist' | 'workout' | 'diet' | 'pomodoro' | 'custom';

export interface CustomCategory {
  id: string;
  name: string;
  color: string;
  icon: string;
  aiTemplate: AiTemplate;
  customPrompt?: string;
}

export interface UserPreferences {
  workStart: string;
  workEnd: string;
  interests: string[];
  bio: string;
  categories?: CustomCategory[];
}

export interface WorkoutExercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
}

export interface WorkoutDayPlan {
  dayLabel: string;
  dayFull: string;
  focus: string;
  duration: string;
  intensity: 'Nhẹ' | 'Trung bình' | 'Cao';
  exercises: WorkoutExercise[];
}

export interface ChecklistItem {
  label: string;
  checked: boolean;
}

export interface PomodoroSegment {
  id: string;
  phase: string;
  durationMinutes: number;
  description: string;
  technique: string;
}

export interface HealthExpansion {
  type: 'health' | 'workout';
  summary?: string;
  activeDayIndex?: number;
  weeklyPlan?: WorkoutDayPlan[];
  exercises?: WorkoutExercise[];
  naviTip?: string;
  caloriesBurnEstimate?: number;
  customNote?: string;
}

export interface DietExpansion {
  type: 'diet';
  mealPeriod?: 'Bữa sáng' | 'Bữa trưa' | 'Bữa tối' | 'Bữa phụ';
  mealName: string;
  calories: number;
  macros: {
    protein: number;
    carbs: number;
    fat: number;
  };
  prepTime?: string;
  ingredients: string[];
  naviTip?: string;
  customNote?: string;
}

export interface StudyExpansion {
  type: 'study' | 'pomodoro';
  topic: string;
  totalMinutes: number;
  segments?: PomodoroSegment[];
  blocks?: PomodoroSegment[];
  goal?: string;
  naviTip?: string;
  customNote?: string;
}

export interface WorkExpansion {
  type: 'work' | 'checklist';
  mode?: string;
  title?: string;
  checklist?: string[];
  items?: ChecklistItem[];
  energyTip?: string;
  naviTip?: string;
  customNote?: string;
}

export interface CustomExpansion {
  type: 'custom';
  title?: string;
  content: string;
  naviTip?: string;
}

export type NaviExpansion =
  | HealthExpansion
  | DietExpansion
  | StudyExpansion
  | WorkExpansion
  | CustomExpansion
  | Record<string, unknown>;

export interface Task {
  id: string;
  occurrenceKey?: string;
  date: string;
  startDate?: string;
  endDate?: string | null;
  startTime: string;
  durationMinutes: number;
  title: string;
  category: TaskCategory;
  completed: boolean;
  notes?: string;
  recurrenceRule?: RecurrenceRule;
  naviVariant: number;
  naviExpansion: NaviExpansion;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'navi';
  content: string;
  timestamp: string;
  createdTasksCount?: number;
  actionTaken?: boolean;
  executedTools?: string[];
  quickActions?: string[];
}

export interface ParsedScheduleResult {
  tasks: Task[];
  summary: string;
  targetDate: string;
}

export interface UserProfile {
  name: string;
  dailyGoalMinutes: number;
  fitnessLevel: string;
}
