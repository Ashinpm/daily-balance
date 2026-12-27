import {
  EXPENSE_CATEGORIES,
  type AreaKey,
  type CoachMessageKind,
  type DailyLog,
  type DateKey,
  type ExpenseCategory,
  type ExpenseItem,
  type FoodItem,
  type PendingActionType,
  type PendingLogAction,
  type PendingLogActionPayload,
  type UserGoals,
} from '../types';
import { addDays, formatHours, getSleepHours, getTodayKey } from '../utils/dates';
import { estimateFoodOffline } from '../utils/foodEstimator';
import { calculateDayScore, getTopImprovements } from '../utils/scoring';
import { createItemId } from '../components/log/shared';

export interface FallbackReplyResult {
  content: string;
  kind: CoachMessageKind;
  pendingAction?: PendingLogAction;
}

const STRUGGLING_PATTERN =
  /\b(hopeless|worthless|suicid\w*|self[- ]?harm|kill myself|end my life|want to die|can'?t go on|can'?t cope|giving up|give up on life|severely depressed|very depressed|panic attack|breaking down|completely overwhelmed|deeply stressed|burnt out|burned out|burnout|so anxious i can'?t|exhausted with life)\b/i;

const CATEGORY_KEYWORDS: Array<{ category: ExpenseCategory; pattern: RegExp }> = [
  {
    category: 'travel',
    pattern:
      /\b(auto|uber|ola|rapido|cab|taxi|bus|train|metro|flight|fuel|petrol|diesel|toll|parking|travel|commute|ride|ticket)\b/i,
  },
  {
    category: 'bills',
    pattern:
      /\b(rent|bill|bills|wifi|internet|broadband|electricity|power|water|gas|recharge|mobile|subscription|emi|insurance|maintenance|utility)\b/i,
  },
  {
    category: 'shopping',
    pattern:
      /\b(clothes|shirt|jeans|shoes|amazon|flipkart|myntra|shop|shopping|gadget|headphones|book|books|gift|skincare|accessories)\b/i,
  },
  {
    category: 'food',
    pattern:
      /\b(lunch|dinner|breakfast|brunch|snack|snacks|coffee|tea|chai|dosa|idli|biryani|meal|pizza|burger|groceries|grocery|milk|fruit|fruits|veg|vegetables|restaurant|zomato|swiggy|cafe|food|tiffin|sambar)\b/i,
  },
];

const WORKOUT_KEYWORDS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Strength', pattern: /\b(strength|weights|lifting|gym|push|pull|legs|upper|lower)\b/i },
  { label: 'Cardio', pattern: /\b(cardio|run|ran|running|jog|jogging|cycling|bike|swim|swimming|hiit)\b/i },
  { label: 'Yoga', pattern: /\b(yoga|pilates|pranayama)\b/i },
  { label: 'Walk', pattern: /\b(walk|walked|walking|stroll)\b/i },
  { label: 'Sports', pattern: /\b(badminton|football|cricket|tennis|basketball|sport|sports)\b/i },
  { label: 'Mobility', pattern: /\b(mobility|stretch|stretching)\b/i },
];

export function detectStrugglingSignal(text: string): boolean {
  return STRUGGLING_PATTERN.test(text);
}

export function inferExpenseCategory(note: string): ExpenseCategory {
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.pattern.test(note)) return entry.category;
  }
  return 'other';
}

function normalizeTimeToken(raw: string): string | null {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(raw.trim());
  if (m) {
    let h = Number(m[1]);
    const min = Number(m[2]);
    const mer = m[3]?.toLowerCase();
    if (min < 0 || min > 59) return null;
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    if (h < 0 || h > 23) return null;
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }

  const mSimple = /^(\d{1,2})\s*(am|pm)$/i.exec(raw.trim());
  if (mSimple) {
    let h = Number(mSimple[1]);
    const mer = mSimple[2].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    if (h < 0 || h > 23) return null;
    return `${String(h).padStart(2, '0')}:00`;
  }

  return null;
}

function summarizePayload(payload: PendingLogActionPayload): string {
  const parts: string[] = [];
  if (payload.expense?.length) {
    for (const e of payload.expense) {
      parts.push(
        `Expense ₹${Math.round(e.amount)} (${e.category}${e.note ? ` · ${e.note}` : ''})`
      );
    }
  }
  if (payload.food?.length) {
    for (const f of payload.food) {
      parts.push(
        `Meal "${f.description}" (${Math.round(f.calories)} kcal, ${Math.round(f.protein)}g protein)`
      );
    }
  }
  if (payload.gym) {
    if (payload.gym.isRestDay) {
      parts.push('Gym: Rest day');
    } else if (payload.gym.minutes !== undefined && payload.gym.minutes !== null) {
      parts.push(
        `Movement: ${payload.gym.minutes} min${payload.gym.workoutType ? ` ${payload.gym.workoutType}` : ''}`
      );
    }
  }
  if (payload.sleep) {
    const bits: string[] = [];
    if (payload.sleep.bedtime) bits.push(`bed ${payload.sleep.bedtime}`);
    if (payload.sleep.wakeTime) bits.push(`wake ${payload.sleep.wakeTime}`);
    if (payload.sleep.quality) bits.push(`quality ${payload.sleep.quality}/5`);
    if (bits.length) parts.push(`Sleep: ${bits.join(', ')}`);
  }
  if (payload.screenTime) {
    const bits: string[] = [];
    if (payload.screenTime.totalHours !== undefined && payload.screenTime.totalHours !== null) {
      bits.push(`total ${formatHours(payload.screenTime.totalHours)}`);
    }
    if (payload.screenTime.socialHours !== undefined && payload.screenTime.socialHours !== null) {
      bits.push(`social ${formatHours(payload.screenTime.socialHours)}`);
    }
    if (bits.length) parts.push(`Screen: ${bits.join(', ')}`);
  }
  if (payload.work?.hours !== undefined && payload.work.hours !== null) {
    parts.push(`Work: ${formatHours(payload.work.hours)}`);
  }
  if (payload.mind) {
    const bits: string[] = [];
    if (payload.mind.mood) bits.push(`mood ${payload.mind.mood}/5`);
    if (payload.mind.stress) bits.push(`stress ${payload.mind.stress}/5`);
    if (payload.mind.energy) bits.push(`energy ${payload.mind.energy}/5`);
    if (bits.length) parts.push(`Mind: ${bits.join(', ')}`);
  }
  return parts.join(' · ');
}

function getActionType(payload: PendingLogActionPayload): PendingActionType {
  const keys = Object.keys(payload).filter((k) => {
    const val = payload[k as keyof PendingLogActionPayload];
    if (Array.isArray(val)) return val.length > 0;
    return val !== undefined && val !== null;
  }) as AreaKey[];

  // Map PendingLogActionPayload key "expense" -> "money", "screenTime" -> "screen"
  const mapped: AreaKey[] = keys.map((k) => {
    const raw = k as string;
    if (raw === 'expense') return 'money';
    if (raw === 'screenTime') return 'screen';
    return k;
  });

  if (mapped.length === 1) return mapped[0];
  return 'multi';
}

export function createPendingActionFromPayload(
  payload: PendingLogActionPayload,
  targetDate: DateKey,
  summaryOverride?: string
): PendingLogAction | null {
  const summary = summaryOverride?.trim() || summarizePayload(payload);
  if (!summary) return null;

  return {
    id: createItemId('act'),
    type: getActionType(payload),
    targetDate,
    summary,
    payload,
    status: 'pending',
  };
}

/**
 * Parses everyday chat phrases into a structured PendingLogAction for user confirmation.
 */
export function parseChatLogAction(text: string, date: DateKey = getTodayKey()): PendingLogAction | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const payload: PendingLogActionPayload = {};

  // 1. Money / Expenses
  // Matches: "spent 250 on lunch", "paid ₹120 auto", "₹500 groceries", "rs 80 tea"
  const expensePatterns = [
    /\b(?:spent|paid|bought)\s+(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr)?(?:\s+(?:on|for|at|to))?\s*([a-zA-Z0-9\s,&'-]*)/i,
    /(?:₹|rs\.?\s*|inr\s*)(\d+(?:\.\d{1,2})?)\s*(?:on|for)?\s*([a-zA-Z0-9\s,&'-]*)/i,
  ];
  for (const re of expensePatterns) {
    const match = re.exec(trimmed);
    if (match) {
      const amount = Number(match[1]);
      if (Number.isFinite(amount) && amount > 0 && amount < 10_000_000) {
        const rawNote = (match[2] ?? '')
          .replace(/^(?:on|for|at|to)\s+/i, '')
          .replace(/\b(today|yesterday|now)\b/gi, '')
          .replace(/[.,!]+$/, '')
          .trim();
        const category = inferExpenseCategory(rawNote || trimmed);
        payload.expense = [
          {
            amount: Math.round(amount * 100) / 100,
            category,
            note: rawNote || '',
          },
        ];
        break;
      }
    }
  }

  // 2. Food (only when explicit eating verb is used so "spent 250 on lunch" stays money-only)
  const foodMatch = /\b(?:ate|had|eaten|logged meal|breakfast|dinner|lunch|snack)\s*:?\s+(.+)/i.exec(trimmed);
  if (foodMatch && !payload.expense) {
    const candidate = foodMatch[1].replace(/[.!?]+$/, '').trim();
    const looksLikeNonFood = /^(a\s+great|a\s+bad|a\s+good|a\s+tough|a\s+rest|a\s+long|a\s+meeting|time|fun|stress)\b/i.test(
      candidate
    );
    if (candidate && !looksLikeNonFood) {
      const estimate = estimateFoodOffline(candidate);
      if (estimate.calories > 0) {
        payload.food = [
          {
            description: candidate,
            calories: estimate.calories,
            protein: estimate.protein,
            source: 'estimated',
          },
        ];
      }
    }
  }

  // 3. Gym / Rest day
  if (/\b(rest day|recovery day|taking rest|off day from gym)\b/i.test(trimmed)) {
    payload.gym = { isRestDay: true };
  } else {
    const gymHourMatch =
      /\b(?:worked out|gym|walk|walked|ran|running|yoga|workout|cardio|strength|trained|exercise[d]?|cycling|swam)\b[^.\d]{0,20}(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)\b/i.exec(
        trimmed
      );
    const gymMinMatch =
      /\b(?:worked out|gym|walk|walked|ran|running|yoga|workout|cardio|strength|trained|exercise[d]?|cycling|swam)\b[^.\d]{0,20}(\d+)\s*(minutes?|mins?|m)\b/i.exec(
        trimmed
      ) ||
      /\b(\d+)\s*(minutes?|mins?|m)\s*(?:of\s+)?(walk|walking|gym|workout|strength|cardio|yoga|run|running|mobility|stretch|stretching|sports|badminton|cricket|cycling)\b/i.exec(
        trimmed
      );

    if (gymMinMatch || gymHourMatch) {
      const minutes = gymMinMatch
        ? Number(gymMinMatch[1])
        : Math.round(Number(gymHourMatch![1]) * 60);
      if (Number.isFinite(minutes) && minutes > 0 && minutes <= 360) {
        let workoutType = '';
        for (const w of WORKOUT_KEYWORDS) {
          if (w.pattern.test(trimmed)) {
            workoutType = w.label;
            break;
          }
        }
        payload.gym = {
          isRestDay: false,
          minutes,
          workoutType,
        };
      }
    }
  }

  // 4. Sleep
  const bedMatch =
    /\b(?:slept(?:\s+at)?|bedtime|bed(?:\s+at)?|went to bed(?:\s+at)?)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i.exec(
      trimmed
    );
  const wakeMatch =
    /\b(?:woke(?:\s+up)?(?:\s+at)?|wake(?:\s+time)?(?:\s+at)?)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i.exec(
      trimmed
    );
  const sleepQualMatch = /\bsleep\s+quality\s*(\d)\b|\bquality\s*(\d)(?:\/5)?\b/i.exec(trimmed);
  if (bedMatch || wakeMatch || sleepQualMatch) {
    const sleepPatch: NonNullable<PendingLogActionPayload['sleep']> = {};
    if (bedMatch) {
      const t = normalizeTimeToken(bedMatch[1]);
      if (t) sleepPatch.bedtime = t;
    }
    if (wakeMatch) {
      const t = normalizeTimeToken(wakeMatch[1]);
      if (t) sleepPatch.wakeTime = t;
    }
    if (sleepQualMatch) {
      const q = Number(sleepQualMatch[1] ?? sleepQualMatch[2]);
      if (q >= 1 && q <= 5) sleepPatch.quality = q;
    }
    if (Object.keys(sleepPatch).length > 0) {
      payload.sleep = sleepPatch;
    }
  }

  // 5. Screen time
  const totalScreenMatch =
    /\b(?:screen(?:\s+time)?|phone)\s*(?:was|is|time)?\s*(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i.exec(
      trimmed
    );
  const socialScreenMatch =
    /\b(?:social(?:\s+media)?)\s*(?:was|is|time)?\s*(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i.exec(
      trimmed
    );
  if (totalScreenMatch || socialScreenMatch) {
    const st: NonNullable<PendingLogActionPayload['screenTime']> = {};
    if (totalScreenMatch) {
      const v = Number(totalScreenMatch[1]);
      if (Number.isFinite(v) && v >= 0 && v <= 24) st.totalHours = v;
    }
    if (socialScreenMatch) {
      const v = Number(socialScreenMatch[1]);
      if (Number.isFinite(v) && v >= 0 && v <= 24) st.socialHours = v;
    }
    if (Object.keys(st).length > 0) {
      payload.screenTime = st;
    }
  }

  // 6. Work / Study (avoid matching "worked out")
  const workMatch =
    /\b(?:worked(?!\s+out)|work|studied|study)\s+(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i.exec(
      trimmed
    );
  if (workMatch) {
    const hours = Number(workMatch[1]);
    if (Number.isFinite(hours) && hours >= 0 && hours <= 24) {
      payload.work = { hours };
    }
  }

  // 7. Mind (mood / stress / energy)
  const moodMatch = /\bmood\s*(?:is|at|:)?\s*([1-5])(?:\/5)?\b/i.exec(trimmed);
  const stressMatch = /\bstress\s*(?:is|at|:)?\s*([1-5])(?:\/5)?\b/i.exec(trimmed);
  const energyMatch = /\benergy\s*(?:is|at|:)?\s*([1-5])(?:\/5)?\b/i.exec(trimmed);
  if (moodMatch || stressMatch || energyMatch) {
    const mind: NonNullable<PendingLogActionPayload['mind']> = {};
    if (moodMatch) mind.mood = Number(moodMatch[1]);
    if (stressMatch) mind.stress = Number(stressMatch[1]);
    if (energyMatch) mind.energy = Number(energyMatch[1]);
    payload.mind = mind;
  }

  return createPendingActionFromPayload(payload, date);
}

/**
 * Cleanly and immutably applies a confirmed PendingLogAction to a DailyLog.
 */
export function applyPendingAction(
  log: DailyLog,
  action: PendingLogAction,
  now: string = new Date().toISOString()
): DailyLog {
  const { payload } = action;
  const nextFood: FoodItem[] = payload.food?.length
    ? [
        ...log.food,
        ...payload.food.map((f) => ({
          id: createItemId('food'),
          description: f.description.trim() || 'Meal',
          calories: Math.max(0, Math.round(f.calories)),
          protein: Math.max(0, Math.round(f.protein)),
          source: f.source ?? 'estimated',
          createdAt: now,
        })),
      ]
    : log.food;

  const nextExpenses: ExpenseItem[] = payload.expense?.length
    ? [
        ...log.expenses,
        ...payload.expense.map((e) => ({
          id: createItemId('exp'),
          amount: Math.max(0, Math.round(e.amount * 100) / 100),
          category: EXPENSE_CATEGORIES.includes(e.category) ? e.category : 'other',
          note: e.note?.trim() ?? '',
          createdAt: now,
        })),
      ]
    : log.expenses;

  return {
    ...log,
    food: nextFood,
    expenses: nextExpenses,
    sleep: payload.sleep ? { ...log.sleep, ...payload.sleep } : log.sleep,
    gym: payload.gym ? { ...log.gym, ...payload.gym } : log.gym,
    screenTime: payload.screenTime
      ? { ...log.screenTime, ...payload.screenTime }
      : log.screenTime,
    mind: payload.mind ? { ...log.mind, ...payload.mind } : log.mind,
    work: payload.work ? { ...log.work, ...payload.work } : log.work,
    updatedAt: now,
  };
}

function getRecentAverages(logs: DailyLog[], todayKey: DateKey) {
  const cutoff = addDays(todayKey, -14);
  const recent = logs.filter((l) => l.date >= cutoff && l.date < todayKey);

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

  const sleepVals = recent.map((l) => getSleepHours(l.sleep)).filter((v): v is number => v !== null);
  const screenVals = recent
    .map((l) => l.screenTime.totalHours)
    .filter((v): v is number => v !== null);
  const spentVals = recent
    .filter((l) => l.expenses.length > 0)
    .map((l) => l.expenses.reduce((s, e) => s + e.amount, 0));
  const stressVals = recent.map((l) => l.mind.stress).filter((v): v is number => v !== null);
  const last7Active = recent
    .filter((l) => l.date >= addDays(todayKey, -7))
    .filter((l) => !l.gym.isRestDay && l.gym.minutes !== null && l.gym.minutes > 0).length;

  return {
    days: recent.length,
    avgSleep: avg(sleepVals),
    avgScreen: avg(screenVals),
    avgSpent: avg(spentVals),
    avgStress: avg(stressVals),
    last7Active,
  };
}

/**
 * Generates a warm, honest, rule-based reply when offline or without an API key.
 */
export function generateFallbackReply(params: {
  userMessage: string;
  kind?: CoachMessageKind;
  goals: UserGoals;
  logs: DailyLog[];
  todayKey?: DateKey;
}): FallbackReplyResult {
  const { userMessage, goals, logs } = params;
  const todayKey = params.todayKey ?? getTodayKey();
  const kind: CoachMessageKind = params.kind ?? 'fallback';

  // Safety-first compassionate response for distress/struggling signals
  if (detectStrugglingSignal(userMessage)) {
    return {
      kind: 'fallback',
      content: [
        "I hear that things feel heavy right now, and I'm glad you said something.",
        "I'm just a simple daily tracking assistant — **not a doctor or therapist** — so I can't replace real human care.",
        'If you feel overwhelmed or unsafe, please consider reaching out to someone you trust or a qualified professional:',
        '- **Tele-MANAS (India, 24×7, free):** Call `14416` or `1-800-891-4416`',
        '- **iCall (TISS):** `9152987821` (Mon–Sat)',
        '- Or talk to a close friend, family member, or doctor today.',
        'For right now, take one small breath — you do not have to solve everything today.',
      ].join('\n\n'),
    };
  }

  const todayLog = logs.find((l) => l.date === todayKey) ?? {
    date: todayKey,
    food: [],
    screenTime: { totalHours: null, socialHours: null },
    sleep: { bedtime: null, wakeTime: null, quality: null },
    gym: { isRestDay: false, minutes: null, workoutType: '' },
    expenses: [],
    mind: { mood: null, stress: null, energy: null, note: '' },
    work: { hours: null },
    updatedAt: new Date().toISOString(),
  };

  const pendingAction = parseChatLogAction(userMessage, todayKey) ?? undefined;
  if (pendingAction && kind === 'chat') {
    return {
      kind: 'fallback',
      pendingAction,
      content: `Got it — I prepared a quick log entry for **${todayKey}**:\n\n- ${pendingAction.summary}\n\nTap **Confirm & log** below if that looks right.`,
    };
  }

  const stats = getRecentAverages(logs, todayKey);
  const breakdown = calculateDayScore(todayLog, goals);
  const improvements = getTopImprovements(todayLog, logs, goals);

  if (kind === 'morning_plan') {
    const bullets: string[] = [];
    if (stats.avgSleep !== null && stats.avgSleep < goals.sleepHours - 0.3) {
      bullets.push(
        `- **Protect sleep tonight:** Recent avg is ${formatHours(stats.avgSleep)} vs your ${formatHours(goals.sleepHours)} goal — aim to wind down 20–30m earlier.`
      );
    } else {
      bullets.push(
        `- **Steady start:** Keep your bedtime anchor around your ${formatHours(goals.sleepHours)} sleep target.`
      );
    }
    if (stats.last7Active < goals.gymDaysPerWeek) {
      bullets.push(
        `- **Movement:** You've done ${stats.last7Active} of ${goals.gymDaysPerWeek} active days this week. Even a 20m walk counts — or take a guilt-free rest day if tired.`
      );
    } else {
      bullets.push(
        `- **Movement:** You're already hitting ${stats.last7Active}/${goals.gymDaysPerWeek} active days — listen to your body today.`
      );
    }
    bullets.push(
      `- **Focus & limits:** Aim to wrap work by ${formatHours(goals.workLimitHours)} and keep phone time near ${formatHours(goals.screenLimitHours)}.`
    );

    return {
      kind: 'morning_plan',
      pendingAction,
      content: [
        `Here's a calm, rule-based plan for today (${todayKey}):`,
        bullets.join('\n'),
        'You can also type things like "ate 2 idlis and coffee" or "spent 150 on lunch" and I\'ll prepare them to log.',
      ].join('\n\n'),
    };
  }

  if (kind === 'evening_review') {
    const lines: string[] = [];
    if (breakdown.dataCompleteness === 0) {
      lines.push("You haven't logged today's areas yet — no stress. Start with sleep and mood, or reply in plain words to log quickly.");
    } else {
      lines.push(
        `Today's balance score is **${breakdown.total}/100** (based on ${Math.round(breakdown.dataCompleteness * 7)} of 7 areas).`
      );
      if (improvements.length > 0) {
        lines.push('Gentle focus for tonight or tomorrow:\n' + improvements.map((i) => `- **${i.title}:** ${i.reason}`).join('\n'));
      } else {
        lines.push('Everything you logged today looks steady and balanced. Nice work keeping things calm.');
      }
    }
    return {
      kind: 'evening_review',
      pendingAction,
      content: lines.join('\n\n'),
    };
  }

  // General offline / no-key guidance
  const parts: string[] = [];
  if (pendingAction) {
    parts.push(`I parsed this entry for **${todayKey}** — tap **Confirm & log** below if accurate: **${pendingAction.summary}**.`);
  }

  if (improvements.length > 0) {
    parts.push(
      'Based on your recent logs (offline rule-based guide):\n' +
        improvements
          .slice(0, 2)
          .map((i) => `- **${i.title}** — ${i.reason} ${i.action}`)
          .join('\n')
    );
  } else if (stats.days > 0) {
    const summaryBits: string[] = [];
    if (stats.avgSleep !== null) summaryBits.push(`sleep avg ${formatHours(stats.avgSleep)}`);
    if (stats.avgScreen !== null) summaryBits.push(`screen avg ${formatHours(stats.avgScreen)}`);
    if (stats.avgSpent !== null) summaryBits.push(`spend avg ₹${Math.round(stats.avgSpent)}`);
    parts.push(
      `Your recent ${stats.days}-day rhythm looks steady${summaryBits.length ? ` (${summaryBits.join(', ')})` : ''}. Keep logging gently whenever you have a minute.`
    );
  } else {
    parts.push(
      'Running in offline rule-based mode. Add a Gemini API key in Settings anytime for personalized AI chat — or keep logging here with phrases like "spent 250 on lunch" or "worked out 30 min walk".'
    );
  }

  return {
    kind: 'fallback',
    pendingAction,
    content: parts.join('\n\n'),
  };
}
