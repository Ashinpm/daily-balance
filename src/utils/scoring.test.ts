import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS, createEmptyDailyLog, type DailyLog } from '../types';
import { addDays } from './dates';
import {
  SCORE_WEIGHTS,
  calculateDayScore,
  calculateStreaks,
  getScoreTier,
  getTopImprovements,
} from './scoring';

function makeBalancedDay(date: string): DailyLog {
  return {
    date,
    food: [
      {
        id: 'f1',
        description: 'Balanced meals',
        calories: 2000,
        protein: 90,
        source: 'manual',
        createdAt: `${date}T13:00:00.000Z`,
      },
    ],
    sleep: { bedtime: '23:00', wakeTime: '06:30', quality: 5 }, // 7.5h
    screenTime: { totalHours: 3, socialHours: 0.5 },
    gym: { isRestDay: false, minutes: 45, workoutType: 'Strength' },
    expenses: [
      {
        id: 'e1',
        amount: 400,
        category: 'food',
        note: 'Groceries',
        createdAt: `${date}T15:00:00.000Z`,
      },
    ],
    mind: { mood: 5, stress: 1, energy: 5, note: 'Steady day' },
    work: { hours: 7.5 },
    updatedAt: `${date}T20:00:00.000Z`,
  };
}

describe('scoring', () => {
  it('weights sum to 100', () => {
    const total = Object.values(SCORE_WEIGHTS).reduce((s, w) => s + w, 0);
    expect(total).toBe(100);
  });

  it('scores an empty day as 0 with completeness 0 and empty tier', () => {
    const empty = createEmptyDailyLog('2026-12-26');
    const breakdown = calculateDayScore(empty, DEFAULT_GOALS);

    expect(breakdown.total).toBe(0);
    expect(breakdown.dataCompleteness).toBe(0);
    expect(breakdown.reasons).toEqual([]);
    expect(getScoreTier(breakdown.total, breakdown.dataCompleteness).id).toBe('empty');
  });

  it('scores a balanced full day near 100 with great tier and concrete reasons', () => {
    const day = makeBalancedDay('2026-12-26');
    const breakdown = calculateDayScore(day, DEFAULT_GOALS);

    expect(breakdown.total).toBe(100);
    expect(breakdown.dataCompleteness).toBe(1);
    expect(getScoreTier(breakdown.total, breakdown.dataCompleteness).id).toBe('great');
    expect(breakdown.areas.sleep.reason).toContain('7h 30m');
    expect(breakdown.areas.food.reason).toContain('2,000');
    expect(breakdown.areas.money.reason).toContain('₹400');
  });

  it('normalizes partial days fairly across only logged areas', () => {
    const partial = createEmptyDailyLog('2026-12-26');
    partial.sleep = { bedtime: '23:00', wakeTime: '06:30', quality: 5 };
    partial.work = { hours: 7 };

    const breakdown = calculateDayScore(partial, DEFAULT_GOALS);
    expect(breakdown.total).toBe(100);
    expect(breakdown.dataCompleteness).toBeCloseTo(2 / 7, 2);
    expect(breakdown.areas.food.score).toBeNull();
  });

  it('gives calm recovery credit for intentional gym rest days', () => {
    const log = createEmptyDailyLog('2026-12-26');
    log.gym = { isRestDay: true, minutes: null, workoutType: '' };

    const breakdown = calculateDayScore(log, DEFAULT_GOALS);
    expect(breakdown.areas.gym.score).toBeGreaterThanOrEqual(78);
    expect(breakdown.areas.gym.score).toBeLessThanOrEqual(85);
    expect(breakdown.areas.gym.reason.toLowerCase()).toContain('rest day');
  });

  it('does not reward extreme under-eating', () => {
    const balanced = createEmptyDailyLog('2026-12-26');
    balanced.food = [
      { id: '1', description: 'Full meals', calories: 1950, protein: 88, source: 'manual', createdAt: '' },
    ];

    const underAte = createEmptyDailyLog('2026-12-26');
    underAte.food = [
      { id: '2', description: 'Very little', calories: 600, protein: 88, source: 'manual', createdAt: '' },
    ];

    const balScore = calculateDayScore(balanced, DEFAULT_GOALS).areas.food.score!;
    const lowScore = calculateDayScore(underAte, DEFAULT_GOALS).areas.food.score!;
    expect(lowScore).toBeLessThan(balScore);
    expect(lowScore).toBeLessThan(65);
  });

  it('tapers work score gently when overworking past limit', () => {
    const steady = createEmptyDailyLog('2026-12-26');
    steady.work = { hours: 8 };

    const overwork = createEmptyDailyLog('2026-12-26');
    overwork.work = { hours: 12 };

    const steadyScore = calculateDayScore(steady, DEFAULT_GOALS).areas.work.score!;
    const overScore = calculateDayScore(overwork, DEFAULT_GOALS).areas.work.score!;
    expect(steadyScore).toBe(100);
    expect(overScore).toBeLessThan(steadyScore);
    expect(overScore).toBeLessThan(70);
  });

  it('computes streaks accurately and stops at gaps', () => {
    const end = '2026-12-26';
    const d0 = makeBalancedDay(end);
    const d1 = makeBalancedDay(addDays(end, -1));
    d1.gym = { isRestDay: true, minutes: null, workoutType: '' }; // rest day preserves movement streak
    const d2 = makeBalancedDay(addDays(end, -2));
    d2.sleep = { bedtime: '02:00', wakeTime: '06:00', quality: 2 }; // breaks sleep streak (4h)
    // d3 intentionally omitted (gap breaks logging, movement, balance streaks)
    const d4 = makeBalancedDay(addDays(end, -4));

    const streaks = calculateStreaks([d0, d1, d2, d4], DEFAULT_GOALS, end);
    expect(streaks.loggingStreak).toBe(3);
    expect(streaks.sleepStreak).toBe(2);
    expect(streaks.movementStreak).toBe(3);
    expect(streaks.balanceStreak).toBe(3);
  });

  it('returns up to 3 grounded, specific improvements from today and recent logs', () => {
    const today = createEmptyDailyLog('2026-12-26');
    today.sleep = { bedtime: '01:30', wakeTime: '07:00', quality: 2 }; // 5.5h
    today.mind = { mood: 3, stress: 5, energy: 2, note: '' };
    today.screenTime = { totalHours: 7, socialHours: 2.5 };
    today.work = { hours: 10.5 };
    today.food = [
      { id: '1', description: 'Light snack', calories: 900, protein: 30, source: 'manual', createdAt: '' },
    ];

    const recent = [makeBalancedDay('2026-12-25'), makeBalancedDay('2026-12-24')];
    const items = getTopImprovements(today, recent, DEFAULT_GOALS);

    expect(items.length).toBe(3);
    expect(items.every((i) => i.reason.length > 10)).toBe(true);
    expect(new Set(items.map((i) => i.area)).size).toBe(3);
  });

  it('maps score tiers cleanly', () => {
    expect(getScoreTier(85, 1).id).toBe('great');
    expect(getScoreTier(72, 1).id).toBe('good');
    expect(getScoreTier(55, 1).id).toBe('okay');
    expect(getScoreTier(30, 1).id).toBe('low');
    expect(getScoreTier(0, 0).id).toBe('empty');
  });
});
