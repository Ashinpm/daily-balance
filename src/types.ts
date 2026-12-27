export type DateKey = string; // Local calendar date in YYYY-MM-DD format

export type ThemeMode = 'amoled' | 'light';

export type AccentColor = 'teal' | 'indigo' | 'violet' | 'coral' | 'emerald' | 'amber';

export interface AccentOption {
  id: AccentColor;
  label: string;
  amoled: string;
  light: string;
  rgb: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  { id: 'teal', label: 'Teal', amoled: '#2DD4BF', light: '#0D9488', rgb: '45, 212, 191' },
  { id: 'indigo', label: 'Indigo', amoled: '#818CF8', light: '#4F46E5', rgb: '129, 140, 248' },
  { id: 'violet', label: 'Violet', amoled: '#C084FC', light: '#7C3AED', rgb: '192, 132, 252' },
  { id: 'coral', label: 'Coral', amoled: '#FB7185', light: '#E11D48', rgb: '251, 113, 133' },
  { id: 'emerald', label: 'Emerald', amoled: '#34D399', light: '#059669', rgb: '52, 211, 153' },
  { id: 'amber', label: 'Amber', amoled: '#FBBF24', light: '#D97706', rgb: '251, 191, 36' },
];

export type NavTab = 'today' | 'calendar' | 'settings';

export type FoodSource = 'ai' | 'estimated' | 'manual';

export interface FoodItem {
  id: string;
  description: string;
  calories: number;
  protein: number;
  source: FoodSource;
  createdAt: string;
}

export interface ScreenTimeLog {
  totalHours: number | null;
  socialHours: number | null;
}

export interface SleepLog {
  bedtime: string | null; // HH:MM (24h)
  wakeTime: string | null; // HH:MM (24h)
  quality: number | null; // 1-5
}

export interface GymLog {
  isRestDay: boolean;
  minutes: number | null;
  workoutType: string;
}

export type ExpenseCategory = 'food' | 'travel' | 'bills' | 'shopping' | 'other';

export interface ExpenseItem {
  id: string;
  amount: number;
  category: ExpenseCategory;
  note: string;
  createdAt: string;
}

export interface MindLog {
  mood: number | null; // 1-5
  stress: number | null; // 1-5
  energy: number | null; // 1-5
  note: string;
}

export interface WorkLog {
  hours: number | null;
}

export interface DailyLog {
  date: DateKey; // YYYY-MM-DD
  food: FoodItem[];
  screenTime: ScreenTimeLog;
  sleep: SleepLog;
  gym: GymLog;
  expenses: ExpenseItem[];
  mind: MindLog;
  work: WorkLog;
  updatedAt: string;
}

export interface UserGoals {
  sleepHours: number;
  calorieTarget: number;
  proteinTarget: number;
  screenLimitHours: number;
  socialLimitHours: number;
  gymDaysPerWeek: number;
  dailyBudget: number;
  workLimitHours: number;
}

export interface ReminderSettings {
  enabled: boolean;
  browserNotifications: boolean;
  missingEntriesTime: string; // HH:MM
  bedtimeReminderTime: string; // HH:MM
  screenLimitAlert: boolean;
  breakIntervalMinutes: number;
}

export interface AppSettings {
  goals: UserGoals;
  theme: ThemeMode;
  accentColor: AccentColor;
  ambientEffects: boolean;
  reminders: ReminderSettings;
  geminiApiKey: string;
  geminiModel: string;
  sampleDataActive: boolean;
}

export type AreaKey = 'food' | 'sleep' | 'screen' | 'gym' | 'money' | 'mind' | 'work';

export interface PendingLogActionPayload {
  food?: Array<Pick<FoodItem, 'description' | 'calories' | 'protein'> & { source?: FoodSource }>;
  expense?: Array<Pick<ExpenseItem, 'amount' | 'category' | 'note'>>;
  sleep?: Partial<SleepLog>;
  gym?: Partial<GymLog>;
  screenTime?: Partial<ScreenTimeLog>;
  mind?: Partial<MindLog>;
  work?: Partial<WorkLog>;
}

export type PendingActionType = AreaKey | 'multi';

export type PendingActionStatus = 'pending' | 'confirmed' | 'dismissed';

export interface PendingLogAction {
  id: string;
  type: PendingActionType;
  targetDate: DateKey;
  summary: string;
  payload: PendingLogActionPayload;
  status: PendingActionStatus;
}

export type CoachMessageKind = 'chat' | 'morning_plan' | 'evening_review' | 'fallback';

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  kind?: CoachMessageKind;
  pendingAction?: PendingLogAction;
}

export interface AreaScoreDetail {
  score: number | null; // 0-100, null when no data logged for this area
  weight: number;
  reason: string;
}

export interface DayScoreBreakdown {
  total: number; // 0-100
  areas: Record<AreaKey, AreaScoreDetail>;
  weights: Record<AreaKey, number>;
  reasons: string[];
  dataCompleteness: number; // 0-1 fraction of areas with data
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  includesApiKey: boolean;
  settings: Omit<AppSettings, 'geminiApiKey'> & { geminiApiKey?: string };
  dailyLogs: DailyLog[];
  coachMessages: CoachMessage[];
}

export interface ExportOptions {
  includeApiKey?: boolean;
}

export interface ImportResult {
  logsImported: number;
  messagesImported: number;
  settingsUpdated: boolean;
  apiKeyIncluded: boolean;
}

export const DEFAULT_GOALS: UserGoals = {
  sleepHours: 7.5,
  calorieTarget: 2000,
  proteinTarget: 90,
  screenLimitHours: 4,
  socialLimitHours: 1,
  gymDaysPerWeek: 4,
  dailyBudget: 600,
  workLimitHours: 8,
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: true,
  browserNotifications: false,
  missingEntriesTime: '20:30',
  bedtimeReminderTime: '22:45',
  screenLimitAlert: true,
  breakIntervalMinutes: 60,
};

export const DEFAULT_SETTINGS: AppSettings = {
  goals: DEFAULT_GOALS,
  theme: 'amoled',
  accentColor: 'teal',
  ambientEffects: true,
  reminders: DEFAULT_REMINDERS,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  sampleDataActive: false,
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'food',
  'travel',
  'bills',
  'shopping',
  'other',
];

export const BACKUP_SCHEMA_VERSION = 1;

export function createEmptyDailyLog(date: DateKey, now: string = new Date().toISOString()): DailyLog {
  return {
    date,
    food: [],
    screenTime: { totalHours: null, socialHours: null },
    sleep: { bedtime: null, wakeTime: null, quality: null },
    gym: { isRestDay: false, minutes: null, workoutType: '' },
    expenses: [],
    mind: { mood: null, stress: null, energy: null, note: '' },
    work: { hours: null },
    updatedAt: now,
  };
}
