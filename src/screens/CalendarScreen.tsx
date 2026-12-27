import { useMemo, useState } from 'react';
import { Award, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { createEmptyDailyLog, type DailyLog, type DateKey, type UserGoals } from '../types';
import {
  formatDisplayDate,
  formatMonthYear,
  getMonthCalendarGrid,
  getMonthRange,
  getTodayKey,
  parseLocalDateKey,
} from '../utils/dates';
import type { FoodEstimateResult } from '../utils/foodEstimator';
import { calculateDayScore, getScoreTier } from '../utils/scoring';
import { DayDetailModal } from '../components/DayDetailModal';
import { TrendCharts } from '../components/TrendCharts';

export interface CalendarScreenProps {
  logs: DailyLog[];
  goals: UserGoals;
  onChangeLog: (log: DailyLog) => void;
  onEstimateFood?: (text: string) => Promise<FoodEstimateResult | null>;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function CalendarScreen({
  logs,
  goals,
  onChangeLog,
  onEstimateFood,
}: CalendarScreenProps) {
  const today = getTodayKey();
  const initialDate = parseLocalDateKey(today);
  const [view, setView] = useState<{ year: number; month: number }>({
    year: initialDate.getFullYear(),
    month: initialDate.getMonth() + 1, // 1-indexed
  });
  const [selectedDate, setSelectedDate] = useState<DateKey | null>(null);

  const isCurrentMonth =
    view.year === initialDate.getFullYear() && view.month === initialDate.getMonth() + 1;

  const logsByDate = useMemo(() => {
    const map = new Map<DateKey, DailyLog>();
    for (const log of logs) {
      map.set(log.date, log);
    }
    return map;
  }, [logs]);

  const cells = useMemo(
    () => getMonthCalendarGrid(view.year, view.month, 1),
    [view.year, view.month]
  );

  const legendItems = useMemo(
    () => [
      { label: 'Great 80+', tier: getScoreTier(85, 1) },
      { label: 'Good 65+', tier: getScoreTier(72, 1) },
      { label: 'Okay 45+', tier: getScoreTier(55, 1) },
      { label: 'Needs care <45', tier: getScoreTier(30, 1) },
      { label: 'Empty', tier: getScoreTier(null, 0) },
    ],
    []
  );

  const monthAnchor = useMemo(() => {
    if (isCurrentMonth) return today;
    const paddedMonth = String(view.month).padStart(2, '0');
    const range = getMonthRange(`${view.year}-${paddedMonth}-01`);
    return range.end < today ? range.end : today;
  }, [isCurrentMonth, today, view.year, view.month]);

  const shiftMonth = (delta: number) => {
    setView((prev) => {
      const next = new Date(prev.year, prev.month - 1 + delta, 1, 12, 0, 0, 0);
      return { year: next.getFullYear(), month: next.getMonth() + 1 };
    });
  };

  const jumpToToday = () => {
    setView({
      year: initialDate.getFullYear(),
      month: initialDate.getMonth() + 1,
    });
  };

  const monthSummary = useMemo(() => {
    const paddedMonth = String(view.month).padStart(2, '0');
    const range = getMonthRange(`${view.year}-${paddedMonth}-01`);
    let loggedDays = 0;
    let scoreSum = 0;
    let bestScore: number | null = null;
    let bestDate: DateKey | null = null;
    let workoutDays = 0;
    let restDays = 0;

    for (const dateKey of range.dates) {
      const log = logsByDate.get(dateKey);
      if (!log) continue;
      const bd = calculateDayScore(log, goals);
      if (bd.dataCompleteness > 0) {
        loggedDays += 1;
        scoreSum += bd.total;
        if (bestScore === null || bd.total > bestScore) {
          bestScore = bd.total;
          bestDate = dateKey;
        }
      }
      if (log.gym.isRestDay) restDays += 1;
      else if (log.gym.minutes !== null && log.gym.minutes > 0) workoutDays += 1;
    }

    return {
      loggedDays,
      totalDays: range.dates.length,
      avgScore: loggedDays > 0 ? Math.round(scoreSum / loggedDays) : null,
      bestScore,
      bestDate,
      workoutDays,
      restDays,
    };
  }, [view.year, view.month, logsByDate, goals]);

  const selectedLog = selectedDate
    ? logsByDate.get(selectedDate) ?? createEmptyDailyLog(selectedDate)
    : null;

  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-4 pb-nav-safe md:px-6 lg:px-8 animate-fade-in">
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--db-text)] md:text-3xl">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-[var(--db-text-secondary)]">
            Tap any day to review or edit your log.
          </p>
        </div>

        {!isCurrentMonth && (
          <button
            type="button"
            onClick={jumpToToday}
            className="db-touch db-press shrink-0 rounded-xl border px-3.5 text-xs font-medium cursor-pointer transition-all hover:border-[var(--db-accent)]"
            style={{
              backgroundColor: 'var(--db-accent-soft)',
              borderColor: 'var(--db-accent-border)',
              color: 'var(--db-accent)',
            }}
          >
            Today
          </button>
        )}
      </header>

      {/* Horizontal month grid + desktop snapshot rail */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
      <section
        className="db-card p-3.5 sm:p-5 space-y-3 xl:col-span-8"
        aria-label="Monthly balance calendar"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="db-touch db-press inline-flex items-center justify-center rounded-xl border border-[var(--db-border)] bg-[var(--db-bg-subtle)] text-[var(--db-text)] cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <h2 className="text-base font-semibold tracking-tight text-[var(--db-text)]">
            {formatMonthYear(view.year, view.month)}
          </h2>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="db-touch db-press inline-flex items-center justify-center rounded-xl border border-[var(--db-border)] bg-[var(--db-bg-subtle)] text-[var(--db-text)] cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-[11px] font-medium text-[var(--db-text-muted)]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar day cells */}
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((dateKey, idx) => {
            if (!dateKey) {
              return <div key={`pad-${idx}`} className="min-h-[48px]" aria-hidden="true" />;
            }
            const dayNum = Number(dateKey.slice(8, 10));
            const log = logsByDate.get(dateKey);
            const breakdown = log ? calculateDayScore(log, goals) : null;
            const hasData = breakdown !== null && breakdown.dataCompleteness > 0;
            const tier = getScoreTier(
              hasData ? breakdown.total : null,
              hasData ? breakdown.dataCompleteness : 0
            );
            const isToday = dateKey === today;

            const ariaLabel = hasData
              ? `${dateKey}, score ${breakdown.total}, ${tier.label}${isToday ? ', today' : ''}`
              : `${dateKey}, no entries logged${isToday ? ', today' : ''}`;

            return (
              <button
                key={dateKey}
                type="button"
                aria-label={ariaLabel}
                data-date={dateKey}
                data-tier={tier.id}
                onClick={() => setSelectedDate(dateKey)}
                className="db-touch db-press flex min-h-[50px] flex-col items-center justify-center rounded-xl border text-center cursor-pointer transition-all duration-150 hover:scale-[1.03] hover:border-[var(--db-accent)] md:min-h-[64px]"
                style={{
                  backgroundColor: hasData ? tier.bgTint : 'var(--db-bg-subtle)',
                  borderColor: isToday
                    ? 'var(--db-accent)'
                    : hasData
                      ? 'var(--db-border-strong)'
                      : 'var(--db-border)',
                  borderWidth: isToday ? '1.5px' : '1px',
                  boxShadow: isToday ? '0 0 0 1px var(--db-accent-border)' : undefined,
                }}
              >
                <span
                  className="text-xs font-medium leading-none tabular-nums md:text-[13px]"
                  style={{
                    color: isToday
                      ? 'var(--db-accent)'
                      : hasData
                        ? 'var(--db-text)'
                        : 'var(--db-text-muted)',
                  }}
                >
                  {dayNum}
                </span>
                {hasData ? (
                  <span
                    className="mt-1 text-[11px] font-semibold leading-none tabular-nums md:text-xs"
                    style={{ color: tier.color }}
                  >
                    {breakdown.total}
                  </span>
                ) : (
                  <span
                    className="mt-1.5 h-1 w-1 rounded-full"
                    style={{ backgroundColor: 'var(--db-border-strong)' }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Tier Legend */}
        <div
          className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 border-t pt-3 text-[11px] text-[var(--db-text-secondary)]"
          style={{ borderColor: 'var(--db-border)' }}
        >
          {legendItems.map(({ label, tier }) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm border"
                style={{
                  backgroundColor: tier.id === 'empty' ? 'var(--db-bg-subtle)' : tier.bgTint,
                  borderColor: tier.id === 'empty' ? 'var(--db-border-strong)' : tier.color,
                }}
                aria-hidden="true"
              />
              <span>{label}</span>
            </span>
          ))}
        </div>
      </section>

      {/* Month Snapshot sidebar (side-by-side on xl, compact row below on smaller screens) */}
      <aside className="db-card p-4 sm:p-5 space-y-4 xl:col-span-4" aria-label="Month snapshot">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--db-accent-soft)',
              color: 'var(--db-accent)',
            }}
            aria-hidden="true"
          >
            <CalendarIcon className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--db-text)]">Month snapshot</h3>
            <p className="text-xs text-[var(--db-text-secondary)]">
              {formatMonthYear(view.year, view.month)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--db-bg-subtle)', borderColor: 'var(--db-border)' }}
          >
            <p className="text-[11px] text-[var(--db-text-muted)]">Avg score</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--db-accent)]">
              {monthSummary.avgScore ?? '—'}
            </p>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--db-bg-subtle)', borderColor: 'var(--db-border)' }}
          >
            <p className="text-[11px] text-[var(--db-text-muted)]">Days logged</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--db-text)]">
              {monthSummary.loggedDays}
              <span className="ml-1 text-xs font-normal text-[var(--db-text-muted)]">
                / {monthSummary.totalDays}
              </span>
            </p>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--db-bg-subtle)', borderColor: 'var(--db-border)' }}
          >
            <div className="flex items-center gap-1 text-[11px] text-[var(--db-text-muted)]">
              <Award className="h-3.5 w-3.5 text-[var(--db-accent)]" aria-hidden="true" />
              <span>Best day</span>
            </div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
              {monthSummary.bestScore ?? '—'}
            </p>
            {monthSummary.bestDate && (
              <p className="text-[11px] text-[var(--db-text-secondary)]">
                {formatDisplayDate(monthSummary.bestDate, today)}
              </p>
            )}
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--db-bg-subtle)', borderColor: 'var(--db-border)' }}
          >
            <div className="flex items-center gap-1 text-[11px] text-[var(--db-text-muted)]">
              <Flame className="h-3.5 w-3.5 text-[var(--db-accent)]" aria-hidden="true" />
              <span>Movement</span>
            </div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
              {monthSummary.workoutDays}
              <span className="ml-1 text-xs font-normal text-[var(--db-text-muted)]">
                active
              </span>
            </p>
            <p className="text-[11px] text-[var(--db-text-secondary)]">
              {monthSummary.restDays} rest {monthSummary.restDays === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>
      </aside>
      </div>

      {/* Weekly & Monthly trend charts */}
      <TrendCharts logs={logs} goals={goals} monthAnchor={monthAnchor} />
      </div>

      {/* Day detail edit modal (outside animated container so fixed positioning locks to viewport) */}
      {selectedDate && selectedLog && (
        <DayDetailModal
          date={selectedDate}
          log={selectedLog}
          goals={goals}
          onChangeLog={onChangeLog}
          onClose={() => setSelectedDate(null)}
          onEstimateFood={onEstimateFood}
        />
      )}
    </>
  );
}
