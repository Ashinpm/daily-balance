import {
  EXPENSE_CATEGORIES,
  type CoachMessage,
  type CoachMessageKind,
  type DailyLog,
  type DateKey,
  type ExpenseCategory,
  type PendingLogAction,
  type PendingLogActionPayload,
  type UserGoals,
} from '../types';
import { addDays, formatHours, getSleepHours, getTodayKey } from '../utils/dates';
import type { FoodEstimateResult } from '../utils/foodEstimator';
import { calculateDayScore } from '../utils/scoring';
import {
  createPendingActionFromPayload,
  generateFallbackReply,
  inferExpenseCategory,
  parseChatLogAction,
} from './coachFallback';

const REQUEST_TIMEOUT_MS = 15_000;
const LOG_ACTION_BLOCK_RE = /```log_action\s*([\s\S]*?)```/i;

function isOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function getEndpoint(model: string): string {
  const safeModel = (model || 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent`;
}

function extractGeminiText(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const candidates = (data as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const parts = (candidates[0] as { content?: { parts?: unknown } })?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const texts = parts
    .map((p) => (typeof (p as { text?: unknown }).text === 'string' ? (p as { text: string }).text : ''))
    .filter(Boolean);
  return texts.length > 0 ? texts.join('\n').trim() : null;
}

async function callGeminiAPI(params: {
  apiKey: string;
  model: string;
  body: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(getEndpoint(params.model), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      body: JSON.stringify(params.body),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}`);
    }

    const json = await response.json();
    const text = extractGeminiText(json);
    if (!text) {
      throw new Error('Gemini API returned an empty response');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Concise plain-text summary of user goals and recent 14 days of logs.
 */
export function buildContextSummary(
  goals: UserGoals,
  logs: DailyLog[],
  todayKey: DateKey = getTodayKey()
): string {
  const goalLine = `Goals: sleep ${formatHours(goals.sleepHours)}, calories ${goals.calorieTarget} kcal, protein ${goals.proteinTarget}g, screen <= ${formatHours(goals.screenLimitHours)} (social <= ${formatHours(goals.socialLimitHours)}), gym ${goals.gymDaysPerWeek} days/wk, budget ₹${goals.dailyBudget}/day, work <= ${formatHours(goals.workLimitHours)}.`;

  const cutoff = addDays(todayKey, -13);
  const recent = logs
    .filter((l) => l.date >= cutoff && l.date <= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (recent.length === 0) {
    return `${goalLine}\nRecent 14 days: no logs recorded yet (today is ${todayKey}).`;
  }

  const lines = recent.map((l) => {
    const score = calculateDayScore(l, goals);
    const bits: string[] = [];
    const sleepH = getSleepHours(l.sleep);
    if (sleepH !== null) bits.push(`sleep ${formatHours(sleepH)}${l.sleep.quality ? ` q${l.sleep.quality}/5` : ''}`);
    if (l.food.length > 0) {
      const cal = Math.round(l.food.reduce((s, f) => s + f.calories, 0));
      const prot = Math.round(l.food.reduce((s, f) => s + f.protein, 0));
      bits.push(`food ${cal}kcal/${prot}gP`);
    }
    if (l.gym.isRestDay) bits.push('gym rest');
    else if (l.gym.minutes) bits.push(`gym ${l.gym.minutes}m${l.gym.workoutType ? ` ${l.gym.workoutType}` : ''}`);
    if (l.screenTime.totalHours !== null) bits.push(`screen ${formatHours(l.screenTime.totalHours)}`);
    if (l.expenses.length > 0) {
      const spent = Math.round(l.expenses.reduce((s, e) => s + e.amount, 0));
      bits.push(`spent ₹${spent}`);
    }
    if (l.mind.mood !== null || l.mind.stress !== null || l.mind.energy !== null) {
      bits.push(
        `mind M${l.mind.mood ?? '-'} S${l.mind.stress ?? '-'} E${l.mind.energy ?? '-'}`
      );
    }
    if (l.work.hours !== null) bits.push(`work ${formatHours(l.work.hours)}`);
    const scoreTxt = score.dataCompleteness > 0 ? `score ${score.total}` : 'empty';
    return `- ${l.date} (${scoreTxt}): ${bits.join(', ') || 'nothing logged'}`;
  });

  return `${goalLine}\nToday: ${todayKey}\nRecent logs (last 14 days):\n${lines.join('\n')}`;
}

export function buildCoachSystemPrompt(
  goals: UserGoals,
  logs: DailyLog[],
  todayKey: DateKey = getTodayKey()
): string {
  return [
    'You are the Daily Balance Coach inside a calm, private personal life-tracking app.',
    'Style & safety rules:',
    '- Be warm, concise, honest, and grounded in the user\'s actual numbers below.',
    '- Zero guilt, zero shaming, zero hustle pressure.',
    '- NEVER recommend extreme dieting, fasting extremes, skipping meals, or over-exercising. Respect rest days.',
    '- You are NOT a doctor, dietitian, or therapist. If the user sounds distressed, hopeless, panicked, or struggling emotionally, warmly acknowledge them, state clearly that you are not a medical or mental health professional, and encourage reaching out to a trusted person or qualified professional (in India: Tele-MANAS 14416 / 1-800-891-4416 or iCall 9152987821).',
    '- Give 1–3 short, specific, realistic next steps.',
    '- If the user asks to log an entry (food, expense in ₹, sleep, gym/rest day, screen time, mind, or work), include at most ONE fenced JSON block using ```log_action so the app can ask for confirmation before saving:',
    '```log_action',
    '{"summary":"Expense ₹250 (food · lunch)","expense":[{"amount":250,"category":"food","note":"lunch"}]}',
    '```',
    'Valid payload keys: food ([{description,calories,protein}]), expense ([{amount,category,note}]), sleep ({bedtime,wakeTime,quality}), gym ({isRestDay,minutes,workoutType}), screenTime ({totalHours,socialHours}), mind ({mood,stress,energy,note}), work ({hours}).',
    'Expense category must be one of: food, travel, bills, shopping, other.',
    '',
    buildContextSummary(goals, logs, todayKey),
  ].join('\n');
}

function sanitizeLogActionPayload(raw: unknown): { payload: PendingLogActionPayload; summary?: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const payload: PendingLogActionPayload = {};

  if (Array.isArray(obj.food)) {
    const food = obj.food
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const desc = typeof item.description === 'string' ? item.description.trim() : '';
        const cal = Number(item.calories);
        const prot = Number(item.protein);
        if (!desc || !Number.isFinite(cal) || cal < 0 || cal > 10_000) return null;
        return {
          description: desc.slice(0, 140),
          calories: Math.round(cal),
          protein: Number.isFinite(prot) && prot >= 0 && prot <= 500 ? Math.round(prot) : 0,
          source: 'ai' as const,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);
    if (food.length > 0) payload.food = food;
  }

  if (Array.isArray(obj.expense)) {
    const expense = obj.expense
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const amount = Number(item.amount);
        if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return null;
        const rawCat = typeof item.category === 'string' ? item.category.toLowerCase().trim() : '';
        const note = typeof item.note === 'string' ? item.note.trim().slice(0, 120) : '';
        const category: ExpenseCategory = EXPENSE_CATEGORIES.includes(rawCat as ExpenseCategory)
          ? (rawCat as ExpenseCategory)
          : inferExpenseCategory(note);
        return {
          amount: Math.round(amount * 100) / 100,
          category,
          note,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);
    if (expense.length > 0) payload.expense = expense;
  }

  if (obj.sleep && typeof obj.sleep === 'object') {
    const s = obj.sleep as Record<string, unknown>;
    const sleep: NonNullable<PendingLogActionPayload['sleep']> = {};
    if (typeof s.bedtime === 'string' && /^\d{2}:\d{2}$/.test(s.bedtime)) sleep.bedtime = s.bedtime;
    if (typeof s.wakeTime === 'string' && /^\d{2}:\d{2}$/.test(s.wakeTime)) sleep.wakeTime = s.wakeTime;
    const q = Number(s.quality);
    if (Number.isFinite(q) && q >= 1 && q <= 5) sleep.quality = Math.round(q);
    if (Object.keys(sleep).length > 0) payload.sleep = sleep;
  }

  if (obj.gym && typeof obj.gym === 'object') {
    const g = obj.gym as Record<string, unknown>;
    const gym: NonNullable<PendingLogActionPayload['gym']> = {};
    if (typeof g.isRestDay === 'boolean') gym.isRestDay = g.isRestDay;
    const mins = Number(g.minutes);
    if (Number.isFinite(mins) && mins >= 0 && mins <= 360) gym.minutes = Math.round(mins);
    if (typeof g.workoutType === 'string') gym.workoutType = g.workoutType.trim().slice(0, 60);
    if (Object.keys(gym).length > 0) payload.gym = gym;
  }

  if (obj.screenTime && typeof obj.screenTime === 'object') {
    const st = obj.screenTime as Record<string, unknown>;
    const screenTime: NonNullable<PendingLogActionPayload['screenTime']> = {};
    const total = Number(st.totalHours);
    const social = Number(st.socialHours);
    if (Number.isFinite(total) && total >= 0 && total <= 24) screenTime.totalHours = Math.round(total * 2) / 2;
    if (Number.isFinite(social) && social >= 0 && social <= 24) screenTime.socialHours = Math.round(social * 2) / 2;
    if (Object.keys(screenTime).length > 0) payload.screenTime = screenTime;
  }

  if (obj.mind && typeof obj.mind === 'object') {
    const m = obj.mind as Record<string, unknown>;
    const mind: NonNullable<PendingLogActionPayload['mind']> = {};
    const mood = Number(m.mood);
    const stress = Number(m.stress);
    const energy = Number(m.energy);
    if (Number.isFinite(mood) && mood >= 1 && mood <= 5) mind.mood = Math.round(mood);
    if (Number.isFinite(stress) && stress >= 1 && stress <= 5) mind.stress = Math.round(stress);
    if (Number.isFinite(energy) && energy >= 1 && energy <= 5) mind.energy = Math.round(energy);
    if (typeof m.note === 'string') mind.note = m.note.trim().slice(0, 200);
    if (Object.keys(mind).length > 0) payload.mind = mind;
  }

  if (obj.work && typeof obj.work === 'object') {
    const w = obj.work as Record<string, unknown>;
    const hours = Number(w.hours);
    if (Number.isFinite(hours) && hours >= 0 && hours <= 24) {
      payload.work = { hours: Math.round(hours * 2) / 2 };
    }
  }

  if (Object.keys(payload).length === 0) return null;
  const summary = typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 180) : undefined;
  return { payload, summary };
}

function parseLogActionFromReply(
  rawText: string,
  targetDate: DateKey
): { cleanContent: string; pendingAction?: PendingLogAction } {
  const match = LOG_ACTION_BLOCK_RE.exec(rawText);
  if (!match) {
    return { cleanContent: rawText.trim() };
  }

  const cleanContent = rawText.replace(LOG_ACTION_BLOCK_RE, '').trim();
  try {
    const parsed = JSON.parse(match[1].trim());
    const sanitized = sanitizeLogActionPayload(parsed);
    if (sanitized) {
      const action = createPendingActionFromPayload(
        sanitized.payload,
        targetDate,
        sanitized.summary
      );
      if (action) return { cleanContent, pendingAction: action };
    }
  } catch {
    // Ignore malformed log_action JSON safely
  }

  return { cleanContent };
}

/**
 * Estimates calories and protein for a plain-text meal using Gemini.
 * Returns null if no key, offline, timeout, or invalid response so callers can fall back cleanly.
 */
export async function estimateFoodWithGemini(
  rawText: string,
  apiKey: string,
  model: string = 'gemini-2.5-flash'
): Promise<FoodEstimateResult | null> {
  const description = rawText.trim();
  const key = apiKey.trim();
  if (!description || !key || !isOnline()) return null;

  try {
    const text = await callGeminiAPI({
      apiKey: key,
      model,
      body: {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Estimate total calories (kcal) and protein (grams) for this meal (Indian or everyday foods): "${description}". Reply ONLY with valid JSON: {"calories": number, "protein": number, "note": "short honest note"}.`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      },
    });

    const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const calories = Number(parsed.calories);
    const protein = Number(parsed.protein);

    if (
      !Number.isFinite(calories) ||
      calories <= 0 ||
      calories > 6000 ||
      !Number.isFinite(protein) ||
      protein < 0 ||
      protein > 350
    ) {
      return null;
    }

    return {
      description,
      calories: Math.round(calories / 5) * 5,
      protein: Math.round(protein),
      source: 'ai',
      matchedItems: [],
      confidence: 'medium',
      note:
        typeof parsed.note === 'string' && parsed.note.trim()
          ? parsed.note.trim().slice(0, 140)
          : 'AI estimate — review and adjust if needed.',
    };
  } catch {
    return null;
  }
}

export interface AskCoachParams {
  userMessage: string;
  kind?: CoachMessageKind;
  goals: UserGoals;
  logs: DailyLog[];
  history: CoachMessage[];
  apiKey: string;
  model: string;
  todayKey?: DateKey;
}

export interface AskCoachResult {
  content: string;
  kind: CoachMessageKind;
  pendingAction?: PendingLogAction;
  usedFallback: boolean;
  fallbackReason?: string;
}

/**
 * Calls Gemini with context & safety rules, or gracefully falls back to rule-based guidance.
 */
export async function askCoach(params: AskCoachParams): Promise<AskCoachResult> {
  const { userMessage, goals, logs, history, apiKey, model } = params;
  const kind: CoachMessageKind = params.kind ?? 'chat';
  const todayKey = params.todayKey ?? getTodayKey();
  const key = apiKey.trim();

  if (!key) {
    const fallback = generateFallbackReply({ userMessage, kind, goals, logs, todayKey });
    return { ...fallback, usedFallback: true, fallbackReason: 'No API key set' };
  }

  if (!isOnline()) {
    const fallback = generateFallbackReply({ userMessage, kind, goals, logs, todayKey });
    return { ...fallback, usedFallback: true, fallbackReason: 'Offline' };
  }

  const promptPrefix =
    kind === 'morning_plan'
      ? 'Create a calm, practical morning plan for today based on my goals and recent 14 days.\n\n'
      : kind === 'evening_review'
        ? 'Give me a gentle, honest evening review of today and 1–2 small steps for tomorrow.\n\n'
        : '';

  const recentHistory = history.slice(-8).map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }],
  }));

  try {
    const rawReply = await callGeminiAPI({
      apiKey: key,
      model,
      body: {
        systemInstruction: {
          parts: [{ text: buildCoachSystemPrompt(goals, logs, todayKey) }],
        },
        contents: [
          ...recentHistory,
          {
            role: 'user',
            parts: [{ text: `${promptPrefix}${userMessage.trim()}` }],
          },
        ],
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 700,
        },
      },
    });

    const { cleanContent, pendingAction: geminiAction } = parseLogActionFromReply(
      rawReply,
      todayKey
    );
    const pendingAction = geminiAction ?? parseChatLogAction(userMessage, todayKey) ?? undefined;

    return {
      content: cleanContent || rawReply,
      kind,
      pendingAction,
      usedFallback: false,
    };
  } catch (err) {
    const fallback = generateFallbackReply({ userMessage, kind, goals, logs, todayKey });
    return {
      ...fallback,
      usedFallback: true,
      fallbackReason: err instanceof Error ? err.message : 'Request failed',
    };
  }
}
