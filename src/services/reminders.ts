import type { AppSettings, AreaKey, DailyLog, DateKey, UserGoals } from '../types';
import { getTodayKey, parseTimeToMinutes } from '../utils/dates';

export interface AppNudge {
  id: string;
  kind: 'missing_entries' | 'bedtime' | 'screen_limit' | 'break';
  title: string;
  body: string;
  actionLabel?: string;
  actionArea?: AreaKey | 'coach';
  severity: 'calm' | 'gentle';
}

export interface EvaluateRemindersParams {
  now: Date;
  log: DailyLog;
  goals: UserGoals;
  settings: AppSettings;
  dismissedIds?: Set<string>;
  minutesSinceBreak?: number;
}

const ORDERED_AREAS: AreaKey[] = ['sleep', 'food', 'screen', 'gym', 'money', 'mind', 'work'];

function isAreaLoggedSimple(log: DailyLog, area: AreaKey): boolean {
  switch (area) {
    case 'food':
      return log.food.length > 0;
    case 'sleep':
      return Boolean(log.sleep.bedtime || log.sleep.wakeTime || log.sleep.quality !== null);
    case 'screen':
      return log.screenTime.totalHours !== null || log.screenTime.socialHours !== null;
    case 'gym':
      return log.gym.isRestDay || (log.gym.minutes !== null && log.gym.minutes > 0);
    case 'money':
      return log.expenses.length > 0;
    case 'mind':
      return (
        log.mind.mood !== null ||
        log.mind.stress !== null ||
        log.mind.energy !== null ||
        log.mind.note.trim().length > 0
      );
    case 'work':
      return log.work.hours !== null;
  }
}

function circularMinuteDelta(nowMinutes: number, targetMinutes: number): number {
  let delta = nowMinutes - targetMinutes;
  if (delta > 720) delta -= 1440;
  if (delta < -720) delta += 1440;
  return delta;
}

/**
 * Evaluates in-app nudges for the current moment.
 * NOTE: Because Daily Balance has no backend server, reminders run only while the app is open.
 */
export function evaluateReminders({
  now,
  log,
  goals,
  settings,
  dismissedIds,
  minutesSinceBreak,
}: EvaluateRemindersParams): AppNudge[] {
  if (!settings.reminders.enabled) return [];

  const dateKey: DateKey = getTodayKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nudges: AppNudge[] = [];

  // 1. Missing entries reminder
  const missingTime = parseTimeToMinutes(settings.reminders.missingEntriesTime);
  if (missingTime !== null && nowMinutes >= missingTime) {
    const loggedCount = ORDERED_AREAS.filter((area) => isAreaLoggedSimple(log, area)).length;
    if (loggedCount < 4) {
      const firstMissing = ORDERED_AREAS.find((area) => !isAreaLoggedSimple(log, area)) ?? 'food';
      nudges.push({
        id: `missing_entries:${dateKey}`,
        kind: 'missing_entries',
        title: 'Quick check-in?',
        body: `You've logged ${loggedCount} of 7 areas today. A minute now keeps your trends honest.`,
        actionLabel: 'Log now',
        actionArea: firstMissing,
        severity: 'calm',
      });
    }
  }

  // 2. Bedtime reminder (30 min before through 45 min after, wrapping cleanly across midnight)
  const bedtimeMinutes = parseTimeToMinutes(settings.reminders.bedtimeReminderTime);
  if (bedtimeMinutes !== null) {
    const delta = circularMinuteDelta(nowMinutes, bedtimeMinutes);
    if (delta >= -30 && delta <= 45) {
      nudges.push({
        id: `bedtime:${dateKey}`,
        kind: 'bedtime',
        title: 'Time to wind down',
        body: `Bedtime goal is around ${settings.reminders.bedtimeReminderTime}. Dim screens and give yourself a calm landing.`,
        actionLabel: 'Log sleep',
        actionArea: 'sleep',
        severity: 'calm',
      });
    }
  }

  // 3. Screen time / social limit alert
  if (settings.reminders.screenLimitAlert) {
    const totalReached =
      log.screenTime.totalHours !== null &&
      goals.screenLimitHours > 0 &&
      log.screenTime.totalHours >= goals.screenLimitHours;
    const socialReached =
      log.screenTime.socialHours !== null &&
      log.screenTime.socialHours > 0 &&
      log.screenTime.socialHours >= goals.socialLimitHours;

    if (totalReached || socialReached) {
      const parts: string[] = [];
      if (totalReached && log.screenTime.totalHours !== null) {
        parts.push(`phone time is at ${log.screenTime.totalHours}h (limit ${goals.screenLimitHours}h)`);
      }
      if (socialReached && log.screenTime.socialHours !== null) {
        parts.push(`social media is at ${log.screenTime.socialHours}h (limit ${goals.socialLimitHours}h)`);
      }
      nudges.push({
        id: `screen_limit:${dateKey}`,
        kind: 'screen_limit',
        title: 'Screen limit reached',
        body: `Heads up: ${parts.join(' and ')}. A short offline pause can reset your focus.`,
        actionLabel: 'Review screen',
        actionArea: 'screen',
        severity: 'gentle',
      });
    }
  }

  // 4. Break interval reminder
  const interval = settings.reminders.breakIntervalMinutes;
  if (interval > 0 && typeof minutesSinceBreak === 'number' && minutesSinceBreak >= interval) {
    nudges.push({
      id: `break:${dateKey}`,
      kind: 'break',
      title: 'Take a short breather',
      body: `You've been active for ${Math.round(minutesSinceBreak)} minutes. Step away, blink, drink water, or stretch for 2 minutes.`,
      actionLabel: 'Check mind',
      actionArea: 'mind',
      severity: 'calm',
    });
  }

  if (!dismissedIds || dismissedIds.size === 0) return nudges;
  return nudges.filter((nudge) => !dismissedIds.has(nudge.id));
}

/**
 * Safely shows a browser Notification if supported and granted.
 * Returns true if the notification was dispatched, false otherwise.
 */
export function sendBrowserNotification(title: string, body: string, tag?: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, {
      body,
      tag,
      icon: '/icons/icon-192.png',
    });
    return true;
  } catch {
    return false;
  }
}
