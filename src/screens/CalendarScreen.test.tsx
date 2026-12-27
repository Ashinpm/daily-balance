import { render, screen, fireEvent } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CalendarScreen } from './CalendarScreen';
import { DEFAULT_GOALS, createEmptyDailyLog, type DailyLog } from '../types';
import { addDays, formatMonthYear, getTodayKey, parseLocalDateKey } from '../utils/dates';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

function buildSampleDay(date: string): DailyLog {
  return {
    ...createEmptyDailyLog(date),
    food: [
      {
        id: `f-${date}`,
        description: '2 dosas, sambar',
        calories: 1950,
        protein: 90,
        source: 'estimated',
        createdAt: new Date().toISOString(),
      },
    ],
    sleep: { bedtime: '23:00', wakeTime: '06:45', quality: 5 },
    screenTime: { totalHours: 3, socialHours: 0.5 },
    gym: { isRestDay: false, minutes: 45, workoutType: 'Strength' },
    expenses: [
      {
        id: `e-${date}`,
        amount: 350,
        category: 'food',
        note: 'Lunch',
        createdAt: new Date().toISOString(),
      },
    ],
    mind: { mood: 5, stress: 1, energy: 5, note: 'Steady day' },
    work: { hours: 7 },
  };
}

describe('CalendarScreen', () => {
  it('renders current month, navigates prev/next, and jumps back to Today', () => {
    const today = getTodayKey();
    const d = parseLocalDateKey(today);
    const currentLabel = formatMonthYear(d.getFullYear(), d.getMonth() + 1);
    const prevDate = new Date(d.getFullYear(), d.getMonth() - 1, 1, 12, 0, 0, 0);
    const prevLabel = formatMonthYear(prevDate.getFullYear(), prevDate.getMonth() + 1);

    render(
      <CalendarScreen
        logs={[]}
        goals={DEFAULT_GOALS}
        onChangeLog={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: currentLabel })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('heading', { name: prevLabel })).toBeInTheDocument();

    const todayBtn = screen.getByRole('button', { name: 'Today' });
    fireEvent.click(todayBtn);
    expect(screen.getByRole('heading', { name: currentLabel })).toBeInTheDocument();
  });

  it('color-codes logged days by score tier and shows unlogged days as empty', () => {
    const today = getTodayKey();
    const yesterday = addDays(today, -1);
    const logs = [buildSampleDay(today)];

    render(
      <CalendarScreen
        logs={logs}
        goals={DEFAULT_GOALS}
        onChangeLog={vi.fn()}
      />
    );

    const todayCell = screen.getByRole('button', { name: new RegExp(today) });
    expect(todayCell).toHaveAttribute('data-tier', 'great');

    // Only assert yesterday's tier if it falls in the same month
    if (yesterday.slice(0, 7) === today.slice(0, 7)) {
      const yesterdayCell = screen.getByRole('button', { name: new RegExp(yesterday) });
      expect(yesterdayCell).toHaveAttribute('data-tier', 'empty');
    }
  });

  it('opens DayDetailModal when tapping a day, toggles breakdown, persists edits, and closes on Escape', () => {
    const today = getTodayKey();
    const onChangeLog = vi.fn();

    render(
      <CalendarScreen
        logs={[buildSampleDay(today)]}
        goals={DEFAULT_GOALS}
        onChangeLog={onChangeLog}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: new RegExp(today) }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    // Rendered via portal directly under document.body (never trapped by transform ancestors)
    expect(dialog.parentElement?.parentElement).toBe(document.body);

    // Expand score breakdown
    fireEvent.click(screen.getByRole('button', { name: /Score breakdown/i }));
    expect(screen.getAllByText('20%').length).toBeGreaterThanOrEqual(2); // Sleep & Mind weights

    // Toggle an area card inside DailyLogEditor (compact mode starts collapsed)
    fireEvent.click(screen.getByRole('button', { name: /Work & study/i }));
    fireEvent.click(screen.getByRole('button', { name: '8h' }));
    expect(onChangeLog).toHaveBeenCalled();
    const lastCall = onChangeLog.mock.calls[onChangeLog.mock.calls.length - 1][0] as DailyLog;
    expect(lastCall.date).toBe(today);
    expect(lastCall.work.hours).toBe(8);

    // Escape closes modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('toggles between Weekly (7d) and Monthly (30d) trend charts', () => {
    const today = getTodayKey();
    const logs = [buildSampleDay(today), buildSampleDay(addDays(today, -1))];

    render(
      <CalendarScreen
        logs={logs}
        goals={DEFAULT_GOALS}
        onChangeLog={vi.fn()}
      />
    );

    const weeklyBtn = screen.getByRole('button', { name: 'Weekly (7d)' });
    const monthlyBtn = screen.getByRole('button', { name: 'Monthly (30d)' });

    expect(weeklyBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Last 7 days/i)).toBeInTheDocument();

    fireEvent.click(monthlyBtn);
    expect(monthlyBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Last 30 days/i)).toBeInTheDocument();
  });
});
