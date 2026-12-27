import type { DateKey, SleepLog } from '../types';

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

/**
 * Formats a Date into a local YYYY-MM-DD key without UTC conversion shifts.
 */
export function formatLocalDateKey(date: Date = new Date()): DateKey {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local YYYY-MM-DD date key.
 */
export function getTodayKey(now: Date = new Date()): DateKey {
  return formatLocalDateKey(now);
}

/**
 * Validates whether a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidDateKey(value: string): value is DateKey {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

/**
 * Parses a local YYYY-MM-DD key into a Date at local noon (safe from DST edge shifts).
 */
export function parseLocalDateKey(key: DateKey): Date {
  const match = DATE_KEY_PATTERN.exec(key);
  if (!match) {
    throw new Error(`Invalid date key: "${key}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    throw new Error(`Invalid calendar date: "${key}".`);
  }
  return d;
}

/**
 * Adds (or subtracts) whole calendar days to a local YYYY-MM-DD key.
 */
export function addDays(key: DateKey, days: number): DateKey {
  const d = parseLocalDateKey(key);
  d.setDate(d.getDate() + Math.trunc(days));
  return formatLocalDateKey(d);
}

/**
 * Signed difference in calendar days (a - b) using local calendar dates.
 */
export function diffDays(a: DateKey, b: DateKey): number {
  const da = parseLocalDateKey(a);
  const db = parseLocalDateKey(b);
  const utcA = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
  const utcB = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
  return Math.round((utcA - utcB) / 86_400_000);
}

/**
 * Returns an inclusive array of YYYY-MM-DD keys from start to end (ascending).
 */
export function getDateRange(start: DateKey, end: DateKey): DateKey[] {
  const total = diffDays(end, start);
  if (total < 0) return [];
  const keys: DateKey[] = [];
  for (let i = 0; i <= total; i++) {
    keys.push(addDays(start, i));
  }
  return keys;
}

/**
 * Returns the N consecutive dates ending at `endKey` (inclusive, ascending).
 */
export function getLastNDays(days: number, endKey: DateKey = getTodayKey()): DateKey[] {
  if (days <= 0) return [];
  return getDateRange(addDays(endKey, -(days - 1)), endKey);
}

/**
 * Returns the Monday-Sunday week containing `anchorKey`.
 */
export function getWeekRange(
  anchorKey: DateKey = getTodayKey(),
  weekStartsOn: 0 | 1 = 1
): { start: DateKey; end: DateKey; dates: DateKey[] } {
  const d = parseLocalDateKey(anchorKey);
  const dow = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const offset = (dow - weekStartsOn + 7) % 7;
  const start = addDays(anchorKey, -offset);
  const end = addDays(start, 6);
  return { start, end, dates: getDateRange(start, end) };
}

/**
 * Returns the first and last calendar day of the month containing `anchorKey`.
 */
export function getMonthRange(
  anchorKey: DateKey = getTodayKey()
): { year: number; month: number; start: DateKey; end: DateKey; dates: DateKey[] } {
  const d = parseLocalDateKey(anchorKey);
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed
  const first = new Date(year, month, 1, 12, 0, 0, 0);
  const last = new Date(year, month + 1, 0, 12, 0, 0, 0);
  const start = formatLocalDateKey(first);
  const end = formatLocalDateKey(last);
  return { year, month: month + 1, start, end, dates: getDateRange(start, end) };
}

/**
 * Returns a calendar grid (multiple of 7 cells) covering the month, with nulls for padding days.
 */
export function getMonthCalendarGrid(
  year: number,
  month1Indexed: number,
  weekStartsOn: 0 | 1 = 1
): Array<DateKey | null> {
  const first = new Date(year, month1Indexed - 1, 1, 12, 0, 0, 0);
  const last = new Date(year, month1Indexed, 0, 12, 0, 0, 0);
  const leading = (first.getDay() - weekStartsOn + 7) % 7;
  const totalDays = last.getDate();

  const cells: Array<DateKey | null> = [];
  for (let i = 0; i < leading; i++) cells.push(null);
  for (let day = 1; day <= totalDays; day++) {
    cells.push(`${year}-${pad2(month1Indexed)}-${pad2(day)}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/**
 * Parses an HH:MM 24h time string into minutes since midnight, or null if invalid.
 */
export function parseTimeToMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * Formats minutes since midnight (wrapping modulo 1440) into HH:MM.
 */
export function formatMinutesToTime(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`;
}

/**
 * Calculates sleep duration in hours between bedtime and wakeTime (handles crossing midnight).
 * Returns null if either time is missing or invalid.
 */
export function calculateSleepDurationHours(
  bedtime: string | null | undefined,
  wakeTime: string | null | undefined
): number | null {
  const bed = parseTimeToMinutes(bedtime);
  const wake = parseTimeToMinutes(wakeTime);
  if (bed === null || wake === null) return null;
  let minutes = wake - bed;
  if (minutes <= 0) {
    minutes += 1440; // crosses midnight (or full 24h if equal, treat > 0 as next day)
  }
  // If bedtime === wakeTime, duration of 24h is almost certainly an accidental duplicate
  if (bed === wake) return 0;
  return Math.round((minutes / 60) * 100) / 100;
}

/**
 * Convenience wrapper for a SleepLog object.
 */
export function getSleepHours(sleep: SleepLog | null | undefined): number | null {
  if (!sleep) return null;
  return calculateSleepDurationHours(sleep.bedtime, sleep.wakeTime);
}

/**
 * Formats hours as e.g. "7h 30m" or "8h".
 */
export function formatHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return '—';
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Human-friendly label for a local YYYY-MM-DD date key (e.g. "Today", "Yesterday", "Mon, 14 Apr").
 */
export function formatDisplayDate(key: DateKey, todayKey: DateKey = getTodayKey()): string {
  const delta = diffDays(key, todayKey);
  if (delta === 0) return 'Today';
  if (delta === -1) return 'Yesterday';
  if (delta === 1) return 'Tomorrow';
  const d = parseLocalDateKey(key);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Full month & year header label (e.g. "December 2026").
 */
export function formatMonthYear(year: number, month1Indexed: number): string {
  const d = new Date(year, month1Indexed - 1, 1, 12, 0, 0, 0);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/**
 * Formats local clock time as HH:MM.
 */
export function formatCurrentTimeHHMM(now: Date = new Date()): string {
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}
