import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  ACCENT_OPTIONS,
  BACKUP_SCHEMA_VERSION,
  DEFAULT_GOALS,
  DEFAULT_REMINDERS,
  DEFAULT_SETTINGS,
  EXPENSE_CATEGORIES,
  createEmptyDailyLog,
  type AccentColor,
  type AppSettings,
  type BackupPayload,
  type CoachMessage,
  type DailyLog,
  type DateKey,
  type ExpenseCategory,
  type ExpenseItem,
  type ExportOptions,
  type FoodItem,
  type FoodSource,
  type ImportResult,
  type PendingLogAction,
  type ThemeMode,
} from '../types';
import { isValidDateKey } from '../utils/dates';

const DB_NAME = 'daily-balance-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'app-settings';
export const THEME_STORAGE_KEY = 'daily-balance:theme';
export const ACCENT_STORAGE_KEY = 'daily-balance:accent';
export const AMBIENT_STORAGE_KEY = 'daily-balance:ambient';

const VALID_ACCENTS = new Set<string>(ACCENT_OPTIONS.map((o) => o.id));

interface DailyBalanceDB extends DBSchema {
  dailyLogs: {
    key: DateKey;
    value: DailyLog;
  };
  settings: {
    key: string;
    value: AppSettings;
  };
  coachMessages: {
    key: string;
    value: CoachMessage;
    indexes: { 'by-createdAt': string };
  };
}

// ---------------------------------------------------------------------------
// In-memory fallback adapter (used only if IndexedDB is completely unavailable)
// ---------------------------------------------------------------------------
let dbPromise: Promise<IDBPDatabase<DailyBalanceDB>> | null = null;
let usingMemoryFallback = false;

const memoryLogs = new Map<DateKey, DailyLog>();
let memorySettings: AppSettings = structuredClone(DEFAULT_SETTINGS);
const memoryMessages = new Map<string, CoachMessage>();

function canUseIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

async function getDB(): Promise<IDBPDatabase<DailyBalanceDB> | null> {
  if (!canUseIndexedDB()) {
    usingMemoryFallback = true;
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<DailyBalanceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('dailyLogs')) {
          db.createObjectStore('dailyLogs', { keyPath: 'date' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('coachMessages')) {
          const store = db.createObjectStore('coachMessages', { keyPath: 'id' });
          store.createIndex('by-createdAt', 'createdAt');
        }
      },
    }).catch((err) => {
      console.warn('[storage] IndexedDB unavailable, falling back to memory:', err);
      usingMemoryFallback = true;
      dbPromise = null;
      throw err;
    });
  }
  try {
    return await dbPromise;
  } catch {
    return null;
  }
}

/**
 * Resets cached DB handle (useful in tests when switching or resetting databases).
 */
export async function resetDBConnection(): Promise<void> {
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch {
      // ignore close errors
    }
    dbPromise = null;
  }
  memoryLogs.clear();
  memorySettings = structuredClone(DEFAULT_SETTINGS);
  memoryMessages.clear();
  usingMemoryFallback = false;
}

export function isUsingMemoryFallback(): boolean {
  return usingMemoryFallback;
}

// ---------------------------------------------------------------------------
// Theme, Accent & Ambient sync helpers (localStorage for flash-free paint)
// ---------------------------------------------------------------------------
export function readStoredThemeSync(): ThemeMode {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS.theme;
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' || raw === 'amoled' ? raw : DEFAULT_SETTINGS.theme;
  } catch {
    return DEFAULT_SETTINGS.theme;
  }
}

export function readStoredAccentSync(): AccentColor {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS.accentColor;
    const raw = localStorage.getItem(ACCENT_STORAGE_KEY);
    return raw && VALID_ACCENTS.has(raw) ? (raw as AccentColor) : DEFAULT_SETTINGS.accentColor;
  } catch {
    return DEFAULT_SETTINGS.accentColor;
  }
}

export function readStoredAmbientSync(): boolean {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS.ambientEffects;
    const raw = localStorage.getItem(AMBIENT_STORAGE_KEY);
    if (raw === 'off') return false;
    if (raw === 'on') return true;
    return DEFAULT_SETTINGS.ambientEffects;
  } catch {
    return DEFAULT_SETTINGS.ambientEffects;
  }
}

export function applyTheme(theme: ThemeMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // ignore storage quota errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#F7F8FA' : '#000000');
    }
  }
}

export function applyAccent(accent: AccentColor): void {
  const safeAccent: AccentColor = VALID_ACCENTS.has(accent) ? accent : DEFAULT_SETTINGS.accentColor;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACCENT_STORAGE_KEY, safeAccent);
    }
  } catch {
    // ignore storage quota errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-accent', safeAccent);
  }
}

export function applyAmbientEffects(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AMBIENT_STORAGE_KEY, enabled ? 'on' : 'off');
    }
  } catch {
    // ignore storage quota errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-ambient', enabled ? 'on' : 'off');
  }
}

// ---------------------------------------------------------------------------
// Safe merging & validation helpers
// ---------------------------------------------------------------------------
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

function asNullableNumber(value: unknown, min = 0, max = Infinity): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function mergeSettings(raw: unknown): AppSettings {
  const src = isRecord(raw) ? raw : {};
  const rawGoals = isRecord(src.goals) ? src.goals : {};
  const rawReminders = isRecord(src.reminders) ? src.reminders : {};
  const theme: ThemeMode = src.theme === 'light' || src.theme === 'amoled'
    ? src.theme
    : DEFAULT_SETTINGS.theme;
  const accentColor: AccentColor =
    typeof src.accentColor === 'string' && VALID_ACCENTS.has(src.accentColor)
      ? (src.accentColor as AccentColor)
      : DEFAULT_SETTINGS.accentColor;
  const ambientEffects = asBoolean(src.ambientEffects, DEFAULT_SETTINGS.ambientEffects);

  return {
    goals: {
      sleepHours: asFiniteNumber(rawGoals.sleepHours, DEFAULT_GOALS.sleepHours, 1),
      calorieTarget: asFiniteNumber(rawGoals.calorieTarget, DEFAULT_GOALS.calorieTarget, 500),
      proteinTarget: asFiniteNumber(rawGoals.proteinTarget, DEFAULT_GOALS.proteinTarget, 10),
      screenLimitHours: asFiniteNumber(rawGoals.screenLimitHours, DEFAULT_GOALS.screenLimitHours, 0.5),
      socialLimitHours: asFiniteNumber(rawGoals.socialLimitHours, DEFAULT_GOALS.socialLimitHours, 0),
      gymDaysPerWeek: Math.min(7, asFiniteNumber(rawGoals.gymDaysPerWeek, DEFAULT_GOALS.gymDaysPerWeek, 0)),
      dailyBudget: asFiniteNumber(rawGoals.dailyBudget, DEFAULT_GOALS.dailyBudget, 0),
      workLimitHours: asFiniteNumber(rawGoals.workLimitHours, DEFAULT_GOALS.workLimitHours, 1),
    },
    theme,
    accentColor,
    ambientEffects,
    reminders: {
      enabled: asBoolean(rawReminders.enabled, DEFAULT_REMINDERS.enabled),
      browserNotifications: asBoolean(rawReminders.browserNotifications, DEFAULT_REMINDERS.browserNotifications),
      missingEntriesTime: asString(rawReminders.missingEntriesTime, DEFAULT_REMINDERS.missingEntriesTime),
      bedtimeReminderTime: asString(rawReminders.bedtimeReminderTime, DEFAULT_REMINDERS.bedtimeReminderTime),
      screenLimitAlert: asBoolean(rawReminders.screenLimitAlert, DEFAULT_REMINDERS.screenLimitAlert),
      breakIntervalMinutes:
        rawReminders.breakIntervalMinutes === 0
          ? 0
          : Math.max(15, asFiniteNumber(rawReminders.breakIntervalMinutes, DEFAULT_REMINDERS.breakIntervalMinutes, 15)),
    },
    geminiApiKey: asString(src.geminiApiKey, DEFAULT_SETTINGS.geminiApiKey),
    geminiModel: asString(src.geminiModel, DEFAULT_SETTINGS.geminiModel).trim() || DEFAULT_SETTINGS.geminiModel,
    sampleDataActive: asBoolean(src.sampleDataActive, DEFAULT_SETTINGS.sampleDataActive),
  };
}

function sanitizeFoodItem(raw: unknown): FoodItem | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id).trim();
  const description = asString(raw.description).trim();
  if (!id || !description) return null;
  const source: FoodSource =
    raw.source === 'ai' || raw.source === 'estimated' || raw.source === 'manual'
      ? raw.source
      : 'manual';
  return {
    id,
    description,
    calories: Math.max(0, asFiniteNumber(raw.calories, 0, 0)),
    protein: Math.max(0, asFiniteNumber(raw.protein, 0, 0)),
    source,
    createdAt: asString(raw.createdAt, new Date().toISOString()),
  };
}

function sanitizeExpenseItem(raw: unknown): ExpenseItem | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id).trim();
  if (!id) return null;
  const rawCat = asString(raw.category);
  const category: ExpenseCategory = (EXPENSE_CATEGORIES as string[]).includes(rawCat)
    ? (rawCat as ExpenseCategory)
    : 'other';
  const amount = asFiniteNumber(raw.amount, 0, 0);
  if (amount <= 0) return null;
  return {
    id,
    amount,
    category,
    note: asString(raw.note, ''),
    createdAt: asString(raw.createdAt, new Date().toISOString()),
  };
}

export function validateDailyLog(raw: unknown): DailyLog | null {
  if (!isRecord(raw)) return null;
  const date = asString(raw.date);
  if (!isValidDateKey(date)) return null;

  const base = createEmptyDailyLog(date, asString(raw.updatedAt, new Date().toISOString()));
  const rawFood = Array.isArray(raw.food) ? raw.food : [];
  const rawExpenses = Array.isArray(raw.expenses) ? raw.expenses : [];
  const rawScreen = isRecord(raw.screenTime) ? raw.screenTime : {};
  const rawSleep = isRecord(raw.sleep) ? raw.sleep : {};
  const rawGym = isRecord(raw.gym) ? raw.gym : {};
  const rawMind = isRecord(raw.mind) ? raw.mind : {};
  const rawWork = isRecord(raw.work) ? raw.work : {};

  return {
    ...base,
    food: rawFood.map(sanitizeFoodItem).filter((item): item is FoodItem => item !== null),
    screenTime: {
      totalHours: asNullableNumber(rawScreen.totalHours, 0, 24),
      socialHours: asNullableNumber(rawScreen.socialHours, 0, 24),
    },
    sleep: {
      bedtime: typeof rawSleep.bedtime === 'string' && rawSleep.bedtime.trim() ? rawSleep.bedtime.trim() : null,
      wakeTime: typeof rawSleep.wakeTime === 'string' && rawSleep.wakeTime.trim() ? rawSleep.wakeTime.trim() : null,
      quality: asNullableNumber(rawSleep.quality, 1, 5),
    },
    gym: {
      isRestDay: asBoolean(rawGym.isRestDay, false),
      minutes: asNullableNumber(rawGym.minutes, 0, 600),
      workoutType: asString(rawGym.workoutType, ''),
    },
    expenses: rawExpenses.map(sanitizeExpenseItem).filter((item): item is ExpenseItem => item !== null),
    mind: {
      mood: asNullableNumber(rawMind.mood, 1, 5),
      stress: asNullableNumber(rawMind.stress, 1, 5),
      energy: asNullableNumber(rawMind.energy, 1, 5),
      note: asString(rawMind.note, ''),
    },
    work: {
      hours: asNullableNumber(rawWork.hours, 0, 24),
    },
    updatedAt: asString(raw.updatedAt, base.updatedAt),
  };
}

function validateCoachMessage(raw: unknown): CoachMessage | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id).trim();
  const role = raw.role === 'user' || raw.role === 'assistant' ? raw.role : null;
  if (!id || !role) return null;
  const content = asString(raw.content);
  const createdAt = asString(raw.createdAt, new Date().toISOString());
  const kind =
    raw.kind === 'chat' ||
    raw.kind === 'morning_plan' ||
    raw.kind === 'evening_review' ||
    raw.kind === 'fallback'
      ? raw.kind
      : undefined;

  let pendingAction: PendingLogAction | undefined;
  if (isRecord(raw.pendingAction)) {
    const pa = raw.pendingAction;
    if (
      typeof pa.id === 'string' &&
      typeof pa.targetDate === 'string' &&
      isValidDateKey(pa.targetDate) &&
      typeof pa.summary === 'string' &&
      isRecord(pa.payload) &&
      (pa.status === 'pending' || pa.status === 'confirmed' || pa.status === 'dismissed')
    ) {
      pendingAction = pa as unknown as PendingLogAction;
    }
  }

  return {
    id,
    role,
    content,
    createdAt,
    ...(kind ? { kind } : {}),
    ...(pendingAction ? { pendingAction } : {}),
  };
}

// ---------------------------------------------------------------------------
// Daily Logs CRUD
// ---------------------------------------------------------------------------
export async function getDailyLog(date: DateKey): Promise<DailyLog | undefined> {
  const db = await getDB();
  if (!db) {
    const log = memoryLogs.get(date);
    return log ? structuredClone(log) : undefined;
  }
  return db.get('dailyLogs', date);
}

export async function getOrCreateDailyLog(date: DateKey): Promise<DailyLog> {
  const existing = await getDailyLog(date);
  return existing ?? createEmptyDailyLog(date);
}

export async function saveDailyLog(log: DailyLog): Promise<DailyLog> {
  const stamped: DailyLog = {
    ...log,
    updatedAt: new Date().toISOString(),
  };
  const db = await getDB();
  if (!db) {
    memoryLogs.set(stamped.date, structuredClone(stamped));
    return structuredClone(stamped);
  }
  await db.put('dailyLogs', stamped);
  return stamped;
}

export async function saveManyDailyLogs(logs: DailyLog[]): Promise<void> {
  if (logs.length === 0) return;
  const db = await getDB();
  if (!db) {
    for (const log of logs) {
      memoryLogs.set(log.date, structuredClone(log));
    }
    return;
  }
  const tx = db.transaction('dailyLogs', 'readwrite');
  for (const log of logs) {
    await tx.store.put(log);
  }
  await tx.done;
}

export async function deleteDailyLog(date: DateKey): Promise<void> {
  const db = await getDB();
  if (!db) {
    memoryLogs.delete(date);
    return;
  }
  await db.delete('dailyLogs', date);
}

export async function getAllDailyLogs(): Promise<DailyLog[]> {
  const db = await getDB();
  const logs = db ? await db.getAll('dailyLogs') : Array.from(memoryLogs.values(), (l) => structuredClone(l));
  return logs.sort((a, b) => a.date.localeCompare(b.date));
}

export async function getDailyLogsInRange(start: DateKey, end: DateKey): Promise<DailyLog[]> {
  const all = await getAllDailyLogs();
  return all.filter((log) => log.date >= start && log.date <= end);
}

export async function hasAnyDailyLogs(): Promise<boolean> {
  const db = await getDB();
  if (!db) return memoryLogs.size > 0;
  return (await db.count('dailyLogs')) > 0;
}

export async function clearAllDailyLogs(): Promise<void> {
  const db = await getDB();
  if (!db) {
    memoryLogs.clear();
    return;
  }
  await db.clear('dailyLogs');
}

// ---------------------------------------------------------------------------
// Settings CRUD
// ---------------------------------------------------------------------------
export async function getSettings(): Promise<AppSettings> {
  const db = await getDB();
  if (!db) {
    return structuredClone(memorySettings);
  }
  const stored = await db.get('settings', SETTINGS_KEY);
  if (!stored) {
    return {
      ...structuredClone(DEFAULT_SETTINGS),
      theme: readStoredThemeSync(),
      accentColor: readStoredAccentSync(),
      ambientEffects: readStoredAmbientSync(),
    };
  }
  return mergeSettings(stored);
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const clean = mergeSettings(settings);
  applyTheme(clean.theme);
  applyAccent(clean.accentColor);
  applyAmbientEffects(clean.ambientEffects);
  const db = await getDB();
  if (!db) {
    memorySettings = structuredClone(clean);
    return structuredClone(clean);
  }
  await db.put('settings', clean, SETTINGS_KEY);
  return clean;
}

export async function updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = {
    ...current,
    ...partial,
    goals: partial.goals ? { ...current.goals, ...partial.goals } : current.goals,
    reminders: partial.reminders ? { ...current.reminders, ...partial.reminders } : current.reminders,
  };
  return saveSettings(next);
}

// ---------------------------------------------------------------------------
// Coach Messages CRUD
// ---------------------------------------------------------------------------
export async function getCoachMessages(): Promise<CoachMessage[]> {
  const db = await getDB();
  const list = db
    ? await db.getAllFromIndex('coachMessages', 'by-createdAt')
    : Array.from(memoryMessages.values(), (m) => structuredClone(m));
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveCoachMessage(message: CoachMessage): Promise<CoachMessage> {
  const db = await getDB();
  if (!db) {
    memoryMessages.set(message.id, structuredClone(message));
    return structuredClone(message);
  }
  await db.put('coachMessages', message);
  return message;
}

export async function clearCoachMessages(): Promise<void> {
  const db = await getDB();
  if (!db) {
    memoryMessages.clear();
    return;
  }
  await db.clear('coachMessages');
}

// ---------------------------------------------------------------------------
// Export / Import / Wipe
// ---------------------------------------------------------------------------
/**
 * Builds a validated JSON backup payload.
 * Security default: `geminiApiKey` is EXCLUDED unless `options.includeApiKey === true`.
 */
export async function exportDataObject(options: ExportOptions = {}): Promise<BackupPayload> {
  const includeApiKey = options.includeApiKey === true;
  const [settings, dailyLogs, coachMessages] = await Promise.all([
    getSettings(),
    getAllDailyLogs(),
    getCoachMessages(),
  ]);

  const { geminiApiKey, ...settingsWithoutKey } = settings;
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    includesApiKey: includeApiKey,
    settings: includeApiKey
      ? { ...settingsWithoutKey, geminiApiKey }
      : settingsWithoutKey,
    dailyLogs,
    coachMessages,
  };
}

export async function exportDataJSON(options: ExportOptions = {}): Promise<string> {
  const payload = await exportDataObject(options);
  return JSON.stringify(payload, null, 2);
}

/**
 * Safely validates and imports a JSON backup string.
 * Preserves the user's existing `geminiApiKey` if the backup omits it.
 */
export async function importDataJSON(jsonString: string): Promise<ImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid JSON file. Could not parse backup.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Invalid backup format: expected a JSON object.');
  }

  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion < 1) {
    throw new Error('Invalid backup format: missing or unsupported schemaVersion.');
  }

  if (!Array.isArray(parsed.dailyLogs)) {
    throw new Error('Invalid backup format: "dailyLogs" must be an array.');
  }

  const validLogs = parsed.dailyLogs
    .map(validateDailyLog)
    .filter((log): log is DailyLog => log !== null);

  if (parsed.dailyLogs.length > 0 && validLogs.length === 0) {
    throw new Error('No valid daily logs found in backup file.');
  }

  const rawMessages = Array.isArray(parsed.coachMessages) ? parsed.coachMessages : [];
  const validMessages = rawMessages
    .map(validateCoachMessage)
    .filter((msg): msg is CoachMessage => msg !== null);

  let settingsUpdated = false;
  let apiKeyIncluded = false;
  if (isRecord(parsed.settings)) {
    const existing = await getSettings();
    const incomingHasKey =
      typeof parsed.settings.geminiApiKey === 'string' && parsed.settings.geminiApiKey.trim().length > 0;
    apiKeyIncluded = incomingHasKey;
    const merged = mergeSettings({
      ...existing,
      ...parsed.settings,
      goals: isRecord(parsed.settings.goals)
        ? { ...existing.goals, ...parsed.settings.goals }
        : existing.goals,
      reminders: isRecord(parsed.settings.reminders)
        ? { ...existing.reminders, ...parsed.settings.reminders }
        : existing.reminders,
      geminiApiKey: incomingHasKey ? parsed.settings.geminiApiKey : existing.geminiApiKey,
    });
    await saveSettings(merged);
    settingsUpdated = true;
  }

  await saveManyDailyLogs(validLogs);

  if (validMessages.length > 0) {
    const db = await getDB();
    if (!db) {
      for (const msg of validMessages) memoryMessages.set(msg.id, structuredClone(msg));
    } else {
      const tx = db.transaction('coachMessages', 'readwrite');
      for (const msg of validMessages) await tx.store.put(msg);
      await tx.done;
    }
  }

  return {
    logsImported: validLogs.length,
    messagesImported: validMessages.length,
    settingsUpdated,
    apiKeyIncluded,
  };
}

/**
 * Clears all daily logs, coach messages, and resets settings back to defaults.
 */
export async function clearAllData(): Promise<void> {
  await Promise.all([clearAllDailyLogs(), clearCoachMessages()]);
  await saveSettings(structuredClone(DEFAULT_SETTINGS));
}
