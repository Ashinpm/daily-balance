import { afterEach, describe, expect, it, vi } from 'vitest';
import { evaluateReminders, sendBrowserNotification } from './reminders';
import { DEFAULT_GOALS, DEFAULT_SETTINGS, createEmptyDailyLog, type AppSettings } from '../types';
import { getTodayKey } from '../utils/dates';

function makeSettings(overrides: Partial<AppSettings['reminders']> = {}): AppSettings {
  return {
    ...structuredClone(DEFAULT_SETTINGS),
    reminders: {
      ...DEFAULT_SETTINGS.reminders,
      ...overrides,
    },
  };
}

describe('reminders service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns nothing when reminders are disabled', () => {
    const now = new Date(2026, 11, 26, 21, 0);
    const log = createEmptyDailyLog(getTodayKey(now));
    const nudges = evaluateReminders({
      now,
      log,
      goals: DEFAULT_GOALS,
      settings: makeSettings({ enabled: false }),
      minutesSinceBreak: 90,
    });
    expect(nudges).toEqual([]);
  });

  it('triggers missing entries reminder past scheduled time when fewer than 4 areas are logged', () => {
    const now = new Date(2026, 11, 26, 21, 0);
    const log = createEmptyDailyLog(getTodayKey(now));
    const nudges = evaluateReminders({
      now,
      log,
      goals: DEFAULT_GOALS,
      settings: makeSettings({ missingEntriesTime: '20:30' }),
    });
    expect(nudges.some((n) => n.kind === 'missing_entries')).toBe(true);

    // Dismissed ID should be skipped
    const missingId = nudges.find((n) => n.kind === 'missing_entries')!.id;
    const afterDismiss = evaluateReminders({
      now,
      log,
      goals: DEFAULT_GOALS,
      settings: makeSettings({ missingEntriesTime: '20:30' }),
      dismissedIds: new Set([missingId]),
    });
    expect(afterDismiss.some((n) => n.kind === 'missing_entries')).toBe(false);
  });

  it('handles bedtime reminder wrapping across midnight', () => {
    // Bedtime 23:45, current time 00:15 (+30 min)
    const afterMidnight = new Date(2026, 11, 27, 0, 15);
    const nudges1 = evaluateReminders({
      now: afterMidnight,
      log: createEmptyDailyLog(getTodayKey(afterMidnight)),
      goals: DEFAULT_GOALS,
      settings: makeSettings({ bedtimeReminderTime: '23:45', missingEntriesTime: '23:59' }),
    });
    expect(nudges1.some((n) => n.kind === 'bedtime')).toBe(true);

    // Bedtime 00:15, current time 23:50 (-25 min)
    const beforeMidnight = new Date(2026, 11, 26, 23, 50);
    const nudges2 = evaluateReminders({
      now: beforeMidnight,
      log: createEmptyDailyLog(getTodayKey(beforeMidnight)),
      goals: DEFAULT_GOALS,
      settings: makeSettings({ bedtimeReminderTime: '00:15', missingEntriesTime: '23:59' }),
    });
    expect(nudges2.some((n) => n.kind === 'bedtime')).toBe(true);

    // Far from bedtime (14:00)
    const midday = new Date(2026, 11, 26, 14, 0);
    const nudges3 = evaluateReminders({
      now: midday,
      log: createEmptyDailyLog(getTodayKey(midday)),
      goals: DEFAULT_GOALS,
      settings: makeSettings({ bedtimeReminderTime: '23:00' }),
    });
    expect(nudges3.some((n) => n.kind === 'bedtime')).toBe(false);
  });

  it('triggers screen limit alert and break interval reminder appropriately', () => {
    const now = new Date(2026, 11, 26, 15, 0);
    const log = createEmptyDailyLog(getTodayKey(now));
    log.screenTime = { totalHours: 4.5, socialHours: 0.5 };

    const nudges = evaluateReminders({
      now,
      log,
      goals: DEFAULT_GOALS,
      settings: makeSettings({ screenLimitAlert: true, breakIntervalMinutes: 60 }),
      minutesSinceBreak: 65,
    });
    expect(nudges.some((n) => n.kind === 'screen_limit')).toBe(true);
    expect(nudges.some((n) => n.kind === 'break')).toBe(true);

    // Off (0) disables break reminder
    const noBreak = evaluateReminders({
      now,
      log,
      goals: DEFAULT_GOALS,
      settings: makeSettings({ screenLimitAlert: false, breakIntervalMinutes: 0 }),
      minutesSinceBreak: 180,
    });
    expect(noBreak.some((n) => n.kind === 'break')).toBe(false);
    expect(noBreak.some((n) => n.kind === 'screen_limit')).toBe(false);
  });

  it('safely dispatches browser notifications only when granted', () => {
    const mockNotification = vi.fn();
    Object.defineProperty(mockNotification, 'permission', {
      value: 'denied',
      configurable: true,
    });
    vi.stubGlobal('Notification', mockNotification);
    expect(sendBrowserNotification('Hi', 'Test')).toBe(false);
    expect(mockNotification).not.toHaveBeenCalled();

    Object.defineProperty(mockNotification, 'permission', {
      value: 'granted',
      configurable: true,
    });
    expect(sendBrowserNotification('Hi', 'Test', 'tag-1')).toBe(true);
    expect(mockNotification).toHaveBeenCalledWith('Hi', expect.objectContaining({ body: 'Test', tag: 'tag-1' }));
  });
});
