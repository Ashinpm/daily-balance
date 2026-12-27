import type {
  AreaKey,
  AreaScoreDetail,
  DailyLog,
  DateKey,
  DayScoreBreakdown,
  UserGoals,
} from '../types';
import { addDays, formatHours, getSleepHours, getTodayKey } from './dates';
import { AREA_ORDER, isAreaLogged } from '../components/log/shared';

export interface ScoreWeightInfo {
  area: AreaKey;
  label: string;
  weight: number;
  summary: string;
}

export interface ScoreTier {
  id: 'great' | 'good' | 'okay' | 'low' | 'empty';
  label: string;
  color: string;
  bgTint: string;
}

export interface StreakSummary {
  loggingStreak: number;
  sleepStreak: number;
  movementStreak: number;
  balanceStreak: number;
}

export interface ImprovementSuggestion {
  id: string;
  area: AreaKey;
  title: string;
  reason: string;
  action: string;
}

export const SCORE_WEIGHTS: Record<AreaKey, number> = {
  sleep: 20,
  mind: 20,
  food: 15,
  gym: 15,
  screen: 10,
  work: 10,
  money: 10,
};

export const SCORE_METHODOLOGY: ScoreWeightInfo[] = [
  {
    area: 'sleep',
    label: 'Sleep',
    weight: 20,
    summary: 'Duration vs your goal (70%) and sleep quality rating 1–5 (30%).',
  },
  {
    area: 'mind',
    label: 'Mind',
    weight: 20,
    summary: 'Mood (40%), lower stress (35%), and energy level (25%).',
  },
  {
    area: 'food',
    label: 'Food',
    weight: 15,
    summary: 'Balanced calories near your target (65%) and protein (35%). Under-eating is never rewarded.',
  },
  {
    area: 'gym',
    label: 'Movement',
    weight: 15,
    summary: 'Active minutes (full credit around 35–60+ min). Rest days earn calm credit (~82/100).',
  },
  {
    area: 'screen',
    label: 'Screen time',
    weight: 10,
    summary: 'Total phone hours (60%) and social media hours (40%) compared to your limits.',
  },
  {
    area: 'work',
    label: 'Work & study',
    weight: 10,
    summary: 'Steady hours within your healthy limit. Overwork gently tapers down instead of adding credit.',
  },
  {
    area: 'money',
    label: 'Spending',
    weight: 10,
    summary: 'Daily spending compared gently against your budget.',
  },
];

function clampScore(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)));
}

function formatINR(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function scoreSleep(log: DailyLog, goals: UserGoals): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.sleep;
  const duration = getSleepHours(log.sleep);
  const quality = log.sleep.quality;

  if (duration === null && quality === null) {
    return { score: null, weight, reason: 'No sleep data logged yet' };
  }

  let durationScore: number | null = null;
  if (duration !== null) {
    const target = Math.max(4, goals.sleepHours);
    if (duration >= target - 0.25 && duration <= target + 1.5) {
      durationScore = 100;
    } else if (duration < target - 0.25) {
      const deficit = target - 0.25 - duration;
      durationScore = Math.max(20, 100 - deficit * 18);
    } else {
      // Slightly over target is mostly fine; very long sleep tapers gently.
      const excess = duration - (target + 1.5);
      durationScore = Math.max(75, 100 - excess * 10);
    }
  }

  const qualityScore = quality !== null ? quality * 20 : null;

  let combined: number;
  if (durationScore !== null && qualityScore !== null) {
    combined = durationScore * 0.7 + qualityScore * 0.3;
  } else if (durationScore !== null) {
    combined = durationScore;
  } else {
    combined = qualityScore ?? 0;
  }

  const parts: string[] = [];
  if (duration !== null) {
    parts.push(`${formatHours(duration)} sleep (goal ${formatHours(goals.sleepHours)})`);
  }
  if (quality !== null) {
    parts.push(`quality ${quality}/5`);
  }

  return {
    score: clampScore(combined),
    weight,
    reason: parts.join(' · '),
  };
}

function scoreMind(log: DailyLog): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.mind;
  const { mood, stress, energy, note } = log.mind;

  const components: Array<{ value: number; w: number }> = [];
  const parts: string[] = [];

  if (mood !== null) {
    components.push({ value: mood * 20, w: 0.4 });
    parts.push(`Mood ${mood}/5`);
  }
  if (stress !== null) {
    components.push({ value: (6 - stress) * 20, w: 0.35 });
    parts.push(`Stress ${stress}/5`);
  }
  if (energy !== null) {
    components.push({ value: energy * 20, w: 0.25 });
    parts.push(`Energy ${energy}/5`);
  }

  if (components.length === 0) {
    return {
      score: null,
      weight,
      reason: note.trim()
        ? 'Note added — rate mood, stress, or energy to score'
        : 'No check-in logged yet',
    };
  }

  const wSum = components.reduce((s, c) => s + c.w, 0);
  const score = components.reduce((s, c) => s + c.value * (c.w / wSum), 0);

  return {
    score: clampScore(score),
    weight,
    reason: parts.join(' · '),
  };
}

function scoreFood(log: DailyLog, goals: UserGoals): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.food;
  if (log.food.length === 0) {
    return { score: null, weight, reason: 'No meals logged yet' };
  }

  const totalCal = log.food.reduce((s, i) => s + (Number.isFinite(i.calories) ? i.calories : 0), 0);
  const totalProt = log.food.reduce((s, i) => s + (Number.isFinite(i.protein) ? i.protein : 0), 0);

  const calTarget = Math.max(800, goals.calorieTarget);
  const protTarget = Math.max(20, goals.proteinTarget);

  const calRatio = totalCal / calTarget;
  let calScore: number;
  if (calRatio >= 0.85 && calRatio <= 1.1) {
    calScore = 100;
  } else if (calRatio < 0.85 && calRatio >= 0.7) {
    // Gentle dip between 70% and 85%
    calScore = 82 + ((calRatio - 0.7) / 0.15) * 18;
  } else if (calRatio < 0.7) {
    // Extreme under-eating is gently penalized — never rewarded!
    calScore = Math.max(15, 82 - (0.7 - calRatio) * 140);
  } else if (calRatio <= 1.35) {
    calScore = 100 - ((calRatio - 1.1) / 0.25) * 35;
  } else {
    calScore = Math.max(20, 65 - (calRatio - 1.35) * 100);
  }

  const protRatio = totalProt / protTarget;
  const protScore = protRatio >= 0.9 ? 100 : Math.max(20, (protRatio / 0.9) * 100);

  const combined = calScore * 0.65 + protScore * 0.35;
  const suffix =
    calRatio < 0.7 ? ' (low intake)' : calRatio > 1.25 ? ' (above target)' : '';

  return {
    score: clampScore(combined),
    weight,
    reason: `${Math.round(totalCal).toLocaleString('en-IN')} / ${goals.calorieTarget.toLocaleString('en-IN')} kcal · ${Math.round(totalProt)} / ${goals.proteinTarget}g protein${suffix}`,
  };
}

function scoreGym(log: DailyLog): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.gym;
  if (log.gym.isRestDay) {
    return {
      score: 82,
      weight,
      reason: 'Intentional rest day — recovery counts as progress',
    };
  }

  const mins = log.gym.minutes;
  if (mins === null || mins <= 0) {
    return { score: null, weight, reason: 'No movement or rest day logged yet' };
  }

  let score: number;
  if (mins < 15) {
    score = 55 + (mins / 15) * 20;
  } else if (mins < 30) {
    score = 75 + ((mins - 15) / 15) * 20;
  } else if (mins <= 120) {
    score = mins >= 35 ? 100 : 95 + ((mins - 30) / 5) * 5;
  } else {
    score = Math.max(85, 100 - (mins - 120) * 0.15);
  }

  const label = log.gym.workoutType.trim() ? ` ${log.gym.workoutType.trim()}` : '';
  return {
    score: clampScore(score),
    weight,
    reason: `${mins} min${label} workout`,
  };
}

function scoreScreen(log: DailyLog, goals: UserGoals): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.screen;
  const total = log.screenTime.totalHours;
  const social = log.screenTime.socialHours;

  if (total === null && social === null) {
    return { score: null, weight, reason: 'No screen time logged yet' };
  }

  const components: Array<{ value: number; w: number }> = [];
  const parts: string[] = [];

  if (total !== null) {
    const limit = Math.max(0.5, goals.screenLimitHours);
    const s =
      total <= limit
        ? 100
        : Math.max(15, 100 - ((total - limit) / limit) * 70);
    components.push({ value: s, w: 0.6 });
    parts.push(`${formatHours(total)} total (limit ${formatHours(goals.screenLimitHours)})`);
  }

  if (social !== null) {
    const limit = Math.max(0.25, goals.socialLimitHours);
    const s =
      social <= limit
        ? 100
        : Math.max(15, 100 - ((social - limit) / limit) * 50);
    components.push({ value: s, w: 0.4 });
    parts.push(`${formatHours(social)} social (limit ${formatHours(goals.socialLimitHours)})`);
  }

  const wSum = components.reduce((s, c) => s + c.w, 0);
  const score = components.reduce((s, c) => s + c.value * (c.w / wSum), 0);

  return {
    score: clampScore(score),
    weight,
    reason: parts.join(' · '),
  };
}

function scoreWork(log: DailyLog, goals: UserGoals): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.work;
  const hours = log.work.hours;
  if (hours === null) {
    return { score: null, weight, reason: 'No work or study hours logged yet' };
  }

  const limit = Math.max(1, goals.workLimitHours);
  let score: number;
  let note = '';

  if (hours >= limit * 0.6 && hours <= limit) {
    score = 100;
    note = 'balanced pace';
  } else if (hours < limit * 0.6) {
    // Light days or weekends are still healthy, just gentler credit
    score = 86 + (hours / (limit * 0.6)) * 14;
    note = 'lighter day';
  } else if (hours <= limit * 1.15) {
    score = 100 - ((hours - limit) / (limit * 0.15)) * 18;
    note = 'slightly past limit';
  } else {
    score = Math.max(25, 82 - ((hours - limit * 1.15) / (limit * 0.5)) * 45);
    note = 'past healthy limit';
  }

  return {
    score: clampScore(score),
    weight,
    reason: `${formatHours(hours)} logged (limit ${formatHours(goals.workLimitHours)}) · ${note}`,
  };
}

function scoreMoney(log: DailyLog, goals: UserGoals): AreaScoreDetail {
  const weight = SCORE_WEIGHTS.money;
  if (log.expenses.length === 0) {
    return { score: null, weight, reason: 'No spending logged yet' };
  }

  const spent = log.expenses.reduce((s, e) => s + (Number.isFinite(e.amount) ? e.amount : 0), 0);
  const budget = Math.max(50, goals.dailyBudget);
  const ratio = spent / budget;

  let score: number;
  if (ratio <= 1.0) {
    score = 100;
  } else if (ratio <= 1.25) {
    score = 100 - ((ratio - 1.0) / 0.25) * 20;
  } else {
    score = Math.max(15, 80 - ((ratio - 1.25) / 0.75) * 55);
  }

  const diff = spent - budget;
  const suffix =
    diff > 0 ? ` (${formatINR(diff)} over)` : ' (within budget)';

  return {
    score: clampScore(score),
    weight,
    reason: `${formatINR(spent)} / ${formatINR(budget)}${suffix}`,
  };
}

export function calculateDayScore(log: DailyLog, goals: UserGoals): DayScoreBreakdown {
  const areas: Record<AreaKey, AreaScoreDetail> = {
    sleep: scoreSleep(log, goals),
    mind: scoreMind(log),
    food: scoreFood(log, goals),
    gym: scoreGym(log),
    screen: scoreScreen(log, goals),
    work: scoreWork(log, goals),
    money: scoreMoney(log, goals),
  };

  let weightedSum = 0;
  let activeWeight = 0;
  let scoredCount = 0;
  const reasons: string[] = [];

  for (const area of AREA_ORDER) {
    const detail = areas[area];
    if (detail.score !== null) {
      weightedSum += detail.score * detail.weight;
      activeWeight += detail.weight;
      scoredCount += 1;
      reasons.push(detail.reason);
    }
  }

  const dataCompleteness = Math.round((scoredCount / AREA_ORDER.length) * 100) / 100;
  const total = activeWeight > 0 ? clampScore(weightedSum / activeWeight) : 0;

  return {
    total,
    areas,
    weights: { ...SCORE_WEIGHTS },
    reasons,
    dataCompleteness,
  };
}

export function getScoreTier(
  score: number | null | undefined,
  completeness?: number
): ScoreTier {
  if (
    score === null ||
    score === undefined ||
    !Number.isFinite(score) ||
    completeness === 0
  ) {
    return {
      id: 'empty',
      label: 'No data',
      color: 'var(--db-text-muted)',
      bgTint: 'var(--db-bg-subtle)',
    };
  }

  if (score >= 80) {
    return {
      id: 'great',
      label: 'Great',
      color: 'var(--db-accent)',
      bgTint: 'var(--db-accent-soft)',
    };
  }

  if (score >= 65) {
    return {
      id: 'good',
      label: 'Good',
      color: '#10B981',
      bgTint: 'rgba(16, 185, 129, 0.14)',
    };
  }

  if (score >= 45) {
    return {
      id: 'okay',
      label: 'Okay',
      color: 'var(--db-status-warn)',
      bgTint: 'var(--db-status-warn-soft)',
    };
  }

  return {
    id: 'low',
    label: 'Needs care',
    color: 'var(--db-status-low)',
    bgTint: 'var(--db-status-low-soft)',
  };
}

export function calculateStreaks(
  logs: DailyLog[],
  goals: UserGoals,
  endDate: DateKey = getTodayKey()
): StreakSummary {
  const byDate = new Map<DateKey, DailyLog>();
  for (const log of logs) {
    byDate.set(log.date, log);
  }

  function countConsecutive(predicate: (log: DailyLog) => boolean): number {
    let streak = 0;
    for (let i = 0; i < 365; i++) {
      const key = addDays(endDate, -i);
      const log = byDate.get(key);
      if (!log || !predicate(log)) break;
      streak += 1;
    }
    return streak;
  }

  const loggingStreak = countConsecutive((log) =>
    AREA_ORDER.some((area) => isAreaLogged(log, area))
  );

  const sleepStreak = countConsecutive((log) => {
    const hrs = getSleepHours(log.sleep);
    return hrs !== null && hrs >= goals.sleepHours - 0.5;
  });

  const movementStreak = countConsecutive(
    (log) => log.gym.isRestDay || (log.gym.minutes !== null && log.gym.minutes >= 15)
  );

  const balanceStreak = countConsecutive((log) => {
    const breakdown = calculateDayScore(log, goals);
    return breakdown.dataCompleteness > 0 && breakdown.total >= 70;
  });

  return {
    loggingStreak,
    sleepStreak,
    movementStreak,
    balanceStreak,
  };
}

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function getTopImprovements(
  todayLog: DailyLog,
  recentLogs: DailyLog[],
  goals: UserGoals
): ImprovementSuggestion[] {
  const today = calculateDayScore(todayLog, goals);

  // Recent history up to 14 days excluding today
  const history = recentLogs
    .filter((l) => l.date < todayLog.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);

  const recentSleep = avg(
    history.map((l) => getSleepHours(l.sleep)).filter((v): v is number => v !== null)
  );
  const recentScreen = avg(
    history.map((l) => l.screenTime.totalHours).filter((v): v is number => v !== null)
  );
  const recentSocial = avg(
    history.map((l) => l.screenTime.socialHours).filter((v): v is number => v !== null)
  );
  const recentStress = avg(
    history.map((l) => l.mind.stress).filter((v): v is number => v !== null)
  );
  const recentProtein = avg(
    history
      .filter((l) => l.food.length > 0)
      .map((l) => l.food.reduce((s, f) => s + f.protein, 0))
  );
  const recentWork = avg(
    history.map((l) => l.work.hours).filter((v): v is number => v !== null)
  );
  const recentSpent = avg(
    history
      .filter((l) => l.expenses.length > 0)
      .map((l) => l.expenses.reduce((s, e) => s + e.amount, 0))
  );
  const last7ActiveDays = history
    .slice(0, 7)
    .filter((l) => l.gym.minutes !== null && l.gym.minutes > 0 && !l.gym.isRestDay).length;

  interface Candidate extends ImprovementSuggestion {
    priority: number;
  }

  const candidates: Candidate[] = [];

  // Sleep
  const todaySleep = getSleepHours(todayLog.sleep);
  if (todaySleep !== null && todaySleep < goals.sleepHours - 0.4) {
    const gap = goals.sleepHours - todaySleep;
    candidates.push({
      id: 'imp-sleep-today',
      area: 'sleep',
      title: 'Wind down a little earlier tonight',
      reason: `You got ${formatHours(todaySleep)} vs your ${formatHours(goals.sleepHours)} goal${recentSleep !== null ? ` (recent avg ${formatHours(recentSleep)})` : ''}.`,
      action: `Aim for ${formatHours(Math.min(1, gap))} extra rest tonight.`,
      priority: (100 - (today.areas.sleep.score ?? 60)) * 0.28 + 10,
    });
  } else if (recentSleep !== null && recentSleep < goals.sleepHours - 0.5) {
    candidates.push({
      id: 'imp-sleep-trend',
      area: 'sleep',
      title: 'Build back your sleep buffer',
      reason: `Recent average is ${formatHours(recentSleep)}, below your ${formatHours(goals.sleepHours)} goal.`,
      action: 'Try dimming screens 30 minutes before bedtime.',
      priority: 18 + (goals.sleepHours - recentSleep) * 8,
    });
  }

  // Mind / Stress
  if (todayLog.mind.stress !== null && todayLog.mind.stress >= 4) {
    candidates.push({
      id: 'imp-mind-stress',
      area: 'mind',
      title: 'Give yourself a short pause',
      reason: `Stress is at ${todayLog.mind.stress}/5 today${recentStress !== null ? ` (recent avg ${recentStress.toFixed(1)}/5)` : ''}.`,
      action: 'Take 5 slow minutes away from tasks or go for a short walk.',
      priority: (100 - (today.areas.mind.score ?? 50)) * 0.25 + 12,
    });
  } else if (todayLog.mind.mood !== null && todayLog.mind.mood <= 2) {
    candidates.push({
      id: 'imp-mind-mood',
      area: 'mind',
      title: 'Keep the rest of today light',
      reason: `Mood is ${todayLog.mind.mood}/5 today — low days happen.`,
      action: 'Pick one easy win and skip non-urgent pressure.',
      priority: 22,
    });
  } else if (recentStress !== null && recentStress >= 3.5) {
    candidates.push({
      id: 'imp-mind-trend',
      area: 'mind',
      title: 'Notice recurring stress',
      reason: `Stress averaged ${recentStress.toFixed(1)}/5 over recent logged days.`,
      action: 'Block a quiet 10-minute reset into your afternoon.',
      priority: 14,
    });
  }

  // Food
  if (todayLog.food.length > 0) {
    const todayCal = todayLog.food.reduce((s, f) => s + f.calories, 0);
    const todayProt = todayLog.food.reduce((s, f) => s + f.protein, 0);
    if (todayCal < goals.calorieTarget * 0.7) {
      candidates.push({
        id: 'imp-food-low',
        area: 'food',
        title: 'Fuel up with another nourishing meal',
        reason: `You've logged ${Math.round(todayCal)} kcal so far vs your ${goals.calorieTarget} kcal target.`,
        action: 'Add a balanced meal or snack with carbs and protein.',
        priority: 24,
      });
    } else if (todayProt < goals.proteinTarget * 0.75) {
      candidates.push({
        id: 'imp-food-protein',
        area: 'food',
        title: 'Add a simple protein boost',
        reason: `Protein is ${Math.round(todayProt)}g of ${goals.proteinTarget}g today${recentProtein !== null ? ` (recent avg ${Math.round(recentProtein)}g)` : ''}.`,
        action: 'Eggs, dal, paneer, curd, or sprouts can close the gap gently.',
        priority: 15,
      });
    } else if (todayCal > goals.calorieTarget * 1.2) {
      candidates.push({
        id: 'imp-food-high',
        area: 'food',
        title: 'Keep dinner light and balanced',
        reason: `Logged ${Math.round(todayCal)} kcal vs your ${goals.calorieTarget} kcal target today.`,
        action: 'Focus on water, veggies, and steady protein for your next meal.',
        priority: 13,
      });
    }
  } else if (recentProtein !== null && recentProtein < goals.proteinTarget * 0.75) {
    candidates.push({
      id: 'imp-food-trend-protein',
      area: 'food',
      title: 'Include protein early today',
      reason: `Recent protein averaged ${Math.round(recentProtein)}g vs your ${goals.proteinTarget}g goal.`,
      action: 'Log breakfast and aim for one protein-rich staple.',
      priority: 12,
    });
  }

  // Screen time
  if (
    todayLog.screenTime.totalHours !== null &&
    todayLog.screenTime.totalHours > goals.screenLimitHours
  ) {
    candidates.push({
      id: 'imp-screen-today',
      area: 'screen',
      title: 'Park your phone for an hour',
      reason: `${formatHours(todayLog.screenTime.totalHours)} today exceeds your ${formatHours(goals.screenLimitHours)} limit${recentScreen !== null ? ` (avg ${formatHours(recentScreen)})` : ''}.`,
      action: 'Try grayscale or leaving your phone in another room this evening.',
      priority: 16 + (todayLog.screenTime.totalHours - goals.screenLimitHours) * 4,
    });
  } else if (
    todayLog.screenTime.socialHours !== null &&
    todayLog.screenTime.socialHours > goals.socialLimitHours
  ) {
    candidates.push({
      id: 'imp-social-today',
      area: 'screen',
      title: 'Pause social scrolling for today',
      reason: `${formatHours(todayLog.screenTime.socialHours)} social time vs your ${formatHours(goals.socialLimitHours)} limit.`,
      action: 'Set a quick timer before opening feeds tonight.',
      priority: 14,
    });
  } else if (recentScreen !== null && recentScreen > goals.screenLimitHours + 0.5) {
    candidates.push({
      id: 'imp-screen-trend',
      area: 'screen',
      title: 'Trim background screen drift',
      reason: `Recent phone time averaged ${formatHours(recentScreen)} vs your ${formatHours(goals.screenLimitHours)} limit${recentSocial !== null ? ` (${formatHours(recentSocial)} social)` : ''}.`,
      action: 'Mute non-essential notifications for the rest of today.',
      priority: 11,
    });
  }

  // Work
  if (todayLog.work.hours !== null && todayLog.work.hours > goals.workLimitHours) {
    candidates.push({
      id: 'imp-work-today',
      area: 'work',
      title: 'Set a clear stop time',
      reason: `${formatHours(todayLog.work.hours)} logged today, past your ${formatHours(goals.workLimitHours)} healthy limit.`,
      action: 'Wrap up your top item and step away to protect energy.',
      priority: 16 + (todayLog.work.hours - goals.workLimitHours) * 4,
    });
  } else if (recentWork !== null && recentWork > goals.workLimitHours + 0.5) {
    candidates.push({
      id: 'imp-work-trend',
      area: 'work',
      title: 'Protect your daily wrap-up time',
      reason: `Work/study averaged ${formatHours(recentWork)} recently vs your ${formatHours(goals.workLimitHours)} limit.`,
      action: 'Pick a realistic stopping hour before evening begins.',
      priority: 11,
    });
  }

  // Movement
  if (
    !todayLog.gym.isRestDay &&
    (todayLog.gym.minutes === null || todayLog.gym.minutes === 0) &&
    last7ActiveDays < goals.gymDaysPerWeek
  ) {
    candidates.push({
      id: 'imp-gym-week',
      area: 'gym',
      title: 'Fit in 15–20 minutes of movement (or claim rest)',
      reason: `${last7ActiveDays} of ${goals.gymDaysPerWeek} weekly active days completed in the last 7 days.`,
      action: 'A short walk, stretch, or quick session counts — or toggle Rest day.',
      priority: 13,
    });
  }

  // Money
  if (todayLog.expenses.length > 0) {
    const todaySpent = todayLog.expenses.reduce((s, e) => s + e.amount, 0);
    if (todaySpent > goals.dailyBudget) {
      candidates.push({
        id: 'imp-money-today',
        area: 'money',
        title: 'Skip optional spends for today',
        reason: `${formatINR(todaySpent)} spent today vs your ${formatINR(goals.dailyBudget)} daily budget.`,
        action: 'Stick to essentials tonight so tomorrow starts fresh.',
        priority: 12 + ((todaySpent - goals.dailyBudget) / Math.max(100, goals.dailyBudget)) * 8,
      });
    }
  } else if (recentSpent !== null && recentSpent > goals.dailyBudget * 1.15) {
    candidates.push({
      id: 'imp-money-trend',
      area: 'money',
      title: 'Keep an eye on daily spending',
      reason: `Recent spend averaged ${formatINR(recentSpent)} vs your ${formatINR(goals.dailyBudget)} budget.`,
      action: 'Log expenses right after paying to stay mindful.',
      priority: 10,
    });
  }

  // Deduplicate by area, sort by priority desc, take top 3
  candidates.sort((a, b) => b.priority - a.priority);
  const picked: ImprovementSuggestion[] = [];
  const seenAreas = new Set<AreaKey>();
  for (const c of candidates) {
    if (seenAreas.has(c.area)) continue;
    seenAreas.add(c.area);
    picked.push({
      id: c.id,
      area: c.area,
      title: c.title,
      reason: c.reason,
      action: c.action,
    });
    if (picked.length === 3) break;
  }

  // Gentle fallback nudges if fewer than 3 suggestions and day is sparse
  if (picked.length === 0) {
    if (today.dataCompleteness === 0) {
      return [
        {
          id: 'imp-start-sleep',
          area: 'sleep',
          title: 'Start with last night’s sleep',
          reason: 'No areas logged yet today — quick taps take under 10 seconds.',
          action: 'Add bedtime and wake time to see your daily score.',
        },
        {
          id: 'imp-start-mind',
          area: 'mind',
          title: 'Do a quick mind check-in',
          reason: 'Mood, stress, and energy make up 20% of your balance score.',
          action: 'Tap how you’re feeling right now.',
        },
        {
          id: 'imp-start-food',
          area: 'food',
          title: 'Jot down your last meal',
          reason: 'Offline estimation calculates rough calories and protein instantly.',
          action: 'Type plain words like “2 idlis, sambar, chai”.',
        },
      ];
    }
  }

  return picked;
}
