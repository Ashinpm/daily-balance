import { describe, expect, it } from 'vitest';
import {
  addDays,
  calculateSleepDurationHours,
  diffDays,
  formatHours,
  formatLocalDateKey,
  getDateRange,
  getLastNDays,
  getMonthCalendarGrid,
  getMonthRange,
  getWeekRange,
  isValidDateKey,
  parseLocalDateKey,
} from './dates';

describe('dates utilities', () => {
  it('formats local dates without UTC drift', () => {
    const lateNight = new Date(2026, 3, 14, 23, 55, 0); // Apr 14, 2026 23:55 local
    expect(formatLocalDateKey(lateNight)).toBe('2026-04-14');

    const earlyMorning = new Date(2026, 0, 1, 0, 5, 0); // Jan 1, 2026 00:05 local
    expect(formatLocalDateKey(earlyMorning)).toBe('2026-01-01');
  });

  it('validates real calendar date keys', () => {
    expect(isValidDateKey('2026-02-28')).toBe(true);
    expect(isValidDateKey('2024-02-29')).toBe(true); // leap year
    expect(isValidDateKey('2026-02-29')).toBe(false); // non-leap year
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('2026-4-1')).toBe(false);
    expect(isValidDateKey('not-a-date')).toBe(false);
  });

  it('parses local date keys at noon to prevent DST shifts', () => {
    const d = parseLocalDateKey('2026-11-01');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(10);
    expect(d.getDate()).toBe(1);
    expect(d.getHours()).toBe(12);
  });

  it('adds and diffs calendar days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(diffDays('2027-01-02', '2026-12-30')).toBe(3);
    expect(diffDays('2026-02-28', '2026-03-01')).toBe(-1);
  });

  it('computes inclusive ranges and last N days', () => {
    expect(getDateRange('2026-05-01', '2026-05-03')).toEqual([
      '2026-05-01',
      '2026-05-02',
      '2026-05-03',
    ]);
    expect(getLastNDays(4, '2026-05-04')).toEqual([
      '2026-05-01',
      '2026-05-02',
      '2026-05-03',
      '2026-05-04',
    ]);
    expect(getDateRange('2026-05-05', '2026-05-01')).toEqual([]);
  });

  it('computes Monday-start week and month ranges', () => {
    // 2026-04-15 is a Wednesday
    const week = getWeekRange('2026-04-15', 1);
    expect(week.start).toBe('2026-04-13');
    expect(week.end).toBe('2026-04-19');
    expect(week.dates).toHaveLength(7);

    const month = getMonthRange('2026-02-10');
    expect(month.start).toBe('2026-02-01');
    expect(month.end).toBe('2026-02-28');
    expect(month.dates).toHaveLength(28);

    const grid = getMonthCalendarGrid(2026, 2, 1);
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean)).toHaveLength(28);
  });

  it('calculates sleep duration crossing midnight and same-day naps', () => {
    expect(calculateSleepDurationHours('23:00', '06:30')).toBe(7.5);
    expect(calculateSleepDurationHours('23:45', '07:15')).toBe(7.5);
    expect(calculateSleepDurationHours('01:00', '08:00')).toBe(7);
    expect(calculateSleepDurationHours('14:00', '15:30')).toBe(1.5);
    expect(calculateSleepDurationHours('07:00', '07:00')).toBe(0);
    expect(calculateSleepDurationHours(null, '07:00')).toBeNull();
    expect(calculateSleepDurationHours('25:00', '07:00')).toBeNull();
  });

  it('formats hours cleanly', () => {
    expect(formatHours(7.5)).toBe('7h 30m');
    expect(formatHours(8)).toBe('8h');
    expect(formatHours(0.75)).toBe('45m');
    expect(formatHours(null)).toBe('—');
  });
});
