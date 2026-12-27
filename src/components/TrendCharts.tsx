import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Coins, Heart, Moon, Sparkles } from 'lucide-react';
import type { DailyLog, DateKey, UserGoals } from '../types';
import {
  formatDisplayDate,
  formatHours,
  getLastNDays,
  getSleepHours,
  getTodayKey,
  parseLocalDateKey,
} from '../utils/dates';
import { calculateDayScore } from '../utils/scoring';

export interface TrendChartsProps {
  logs: DailyLog[];
  goals: UserGoals;
  monthAnchor?: DateKey;
}

type RangeMode = 'weekly' | 'monthly';

interface ChartPoint {
  date: DateKey;
  label: string;
  fullDate: string;
  score: number | null;
  sleepHours: number | null;
  screenHours: number | null;
  socialHours: number | null;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  spent: number | null;
  gymMinutes: number | null;
  isRestDay: boolean;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string | null;
  color?: string;
  dataKey?: string;
  payload?: ChartPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  valueFormatter?: (value: number, dataKey?: string) => string;
}

function ChartTooltip({ active, payload, valueFormatter }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  const validItems = payload.filter(
    (entry) => typeof entry.value === 'number' && Number.isFinite(entry.value)
  );
  if (validItems.length === 0) return null;

  return (
    <div
      className="rounded-xl border px-3 py-2 text-xs shadow-lg"
      style={{
        backgroundColor: 'var(--db-surface-elevated)',
        borderColor: 'var(--db-border-strong)',
        color: 'var(--db-text)',
      }}
    >
      {point && (
        <p className="mb-1 font-semibold text-[var(--db-text)]">{point.fullDate}</p>
      )}
      <div className="space-y-1">
        {validItems.map((entry) => {
          const val = entry.value as number;
          const formatted = valueFormatter
            ? valueFormatter(val, entry.dataKey)
            : String(val);
          return (
            <div
              key={entry.dataKey ?? entry.name}
              className="flex items-center justify-between gap-3 tabular-nums"
            >
              <span className="flex items-center gap-1.5 text-[var(--db-text-secondary)]">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color ?? 'var(--db-accent)' }}
                />
                {entry.name}
              </span>
              <span className="font-medium text-[var(--db-text)]">{formatted}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatAxisLabel(dateKey: DateKey, range: RangeMode): string {
  const d = parseLocalDateKey(dateKey);
  if (range === 'weekly') {
    return d.toLocaleDateString('en-IN', { weekday: 'short' });
  }
  return String(d.getDate());
}

export function TrendCharts({ logs, goals, monthAnchor }: TrendChartsProps) {
  const [range, setRange] = useState<RangeMode>('weekly');

  const today = getTodayKey();
  const endKey = monthAnchor ?? today;
  const daysCount = range === 'weekly' ? 7 : 30;

  const { points, summary } = useMemo(() => {
    const map = new Map<DateKey, DailyLog>();
    for (const log of logs) {
      map.set(log.date, log);
    }

    const dates = getLastNDays(daysCount, endKey);
    const chartPoints: ChartPoint[] = [];

    const scores: number[] = [];
    const sleeps: number[] = [];
    const screens: number[] = [];
    let totalSpent = 0;
    let spentDays = 0;
    let workoutDays = 0;
    let restDays = 0;
    let loggedDays = 0;

    for (const date of dates) {
      const log = map.get(date);
      if (!log) {
        chartPoints.push({
          date,
          label: formatAxisLabel(date, range),
          fullDate: formatDisplayDate(date, today),
          score: null,
          sleepHours: null,
          screenHours: null,
          socialHours: null,
          mood: null,
          energy: null,
          stress: null,
          spent: null,
          gymMinutes: null,
          isRestDay: false,
        });
        continue;
      }

      const breakdown = calculateDayScore(log, goals);
      const hasData = breakdown.dataCompleteness > 0;
      if (hasData) loggedDays += 1;

      const score = hasData ? breakdown.total : null;
      if (score !== null) scores.push(score);

      const sleepHours = getSleepHours(log.sleep);
      if (sleepHours !== null) sleeps.push(sleepHours);

      const screenHours = log.screenTime.totalHours;
      if (screenHours !== null) screens.push(screenHours);

      const daySpent = log.expenses.reduce((sum, item) => sum + item.amount, 0);
      const spent = log.expenses.length > 0 ? Math.round(daySpent) : null;
      if (spent !== null) {
        totalSpent += spent;
        spentDays += 1;
      }

      const isRestDay = log.gym.isRestDay;
      const activeMinutes =
        !isRestDay && log.gym.minutes !== null && log.gym.minutes > 0
          ? log.gym.minutes
          : null;
      if (activeMinutes !== null) workoutDays += 1;
      else if (isRestDay) restDays += 1;

      chartPoints.push({
        date,
        label: formatAxisLabel(date, range),
        fullDate: formatDisplayDate(date, today),
        score,
        sleepHours,
        screenHours,
        socialHours: log.screenTime.socialHours,
        mood: log.mind.mood,
        energy: log.mind.energy,
        stress: log.mind.stress,
        spent,
        gymMinutes: activeMinutes ?? (isRestDay ? 0 : null),
        isRestDay,
      });
    }

    return {
      points: chartPoints,
      summary: {
        loggedDays,
        avgScore: average(scores),
        avgSleep: average(sleeps),
        avgScreen: average(screens),
        totalSpent,
        spentDays,
        workoutDays,
        restDays,
      },
    };
  }, [logs, goals, endKey, daysCount, range, today]);

  const xTickInterval = range === 'weekly' ? 0 : 4;
  const hasAnyScore = summary.avgScore !== null;
  const hasSleepOrScreen = points.some((p) => p.sleepHours !== null || p.screenHours !== null);
  const hasMind = points.some((p) => p.mood !== null || p.energy !== null || p.stress !== null);
  const hasSpend = points.some((p) => p.spent !== null);
  const hasGym = points.some((p) => p.gymMinutes !== null || p.isRestDay);

  const rangeLabel = range === 'weekly' ? 'Last 7 days' : 'Last 30 days';

  return (
    <section className="space-y-4" aria-label="Trend charts">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[var(--db-text)]">
            Trends
          </h2>
          <p className="text-xs text-[var(--db-text-secondary)]">
            {rangeLabel} · {summary.loggedDays} logged {summary.loggedDays === 1 ? 'day' : 'days'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Trend range"
          className="inline-flex rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--db-surface)',
            borderColor: 'var(--db-border)',
          }}
        >
          {(
            [
              { id: 'weekly' as const, label: 'Weekly (7d)' },
              { id: 'monthly' as const, label: 'Monthly (30d)' },
            ]
          ).map((option) => {
            const active = range === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(option.id)}
                className="db-touch db-press rounded-lg px-3 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--db-accent-soft)' : 'transparent',
                  color: active ? 'var(--db-accent)' : 'var(--db-text-secondary)',
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary stat pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="db-card p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--db-text-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--db-accent)]" aria-hidden="true" />
            <span>Avg score</span>
          </div>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
            {summary.avgScore !== null ? Math.round(summary.avgScore) : '—'}
          </p>
        </div>

        <div className="db-card p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--db-text-muted)]">
            <Moon className="h-3.5 w-3.5 text-[var(--db-accent)]" aria-hidden="true" />
            <span>Avg sleep</span>
          </div>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
            {formatHours(summary.avgSleep)}
          </p>
        </div>

        <div className="db-card p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--db-text-muted)]">
            <Activity className="h-3.5 w-3.5" style={{ color: 'var(--db-status-warn)' }} aria-hidden="true" />
            <span>Avg screen</span>
          </div>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
            {formatHours(summary.avgScreen)}
          </p>
        </div>

        <div className="db-card p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--db-text-muted)]">
            <Coins className="h-3.5 w-3.5 text-[var(--db-accent)]" aria-hidden="true" />
            <span>Spent</span>
          </div>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
            {summary.spentDays > 0 ? formatRupees(summary.totalSpent) : '—'}
          </p>
        </div>

        <div className="db-card col-span-2 p-3 sm:col-span-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--db-text-muted)]">
            <Heart className="h-3.5 w-3.5 text-[var(--db-accent)]" aria-hidden="true" />
            <span>Workouts</span>
          </div>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--db-text)]">
            {summary.workoutDays}
            {summary.restDays > 0 && (
              <span className="ml-1.5 text-xs font-normal text-[var(--db-text-muted)]">
                +{summary.restDays} rest
              </span>
            )}
          </p>
        </div>
      </div>

      {summary.loggedDays === 0 ? (
        <div className="db-card p-6 text-center text-sm text-[var(--db-text-secondary)]">
          No logged entries in this {range === 'weekly' ? '7-day' : '30-day'} window yet. Tap
          any date above to add a day, or load sample data in Settings.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 1. Balance Score (hero wide card on desktop) */}
          <div className="db-card p-4 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--db-text)]">Balance Score</h3>
                <p className="text-xs text-[var(--db-text-muted)]">0–100 across logged areas</p>
              </div>
              {summary.avgScore !== null && (
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
                  style={{
                    backgroundColor: 'var(--db-accent-soft)',
                    color: 'var(--db-accent)',
                  }}
                >
                  Avg {Math.round(summary.avgScore)}
                </span>
              )}
            </div>
            {hasAnyScore ? (
              <div className="h-[200px] w-full md:h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={points} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dbScoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--db-accent)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--db-accent)" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--db-border)"
                    />
                    <XAxis
                      dataKey="label"
                      interval={xTickInterval}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 50, 80, 100]}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine
                      y={80}
                      stroke="var(--db-accent)"
                      strokeDasharray="4 4"
                      strokeOpacity={0.35}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) => `${Math.round(val)} / 100`}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      name="Score"
                      stroke="var(--db-accent)"
                      strokeWidth={2.2}
                      fill="url(#dbScoreGrad)"
                      connectNulls
                      dot={range === 'weekly' ? { r: 3, fill: 'var(--db-accent)', strokeWidth: 0 } : false}
                      activeDot={{ r: 5, fill: 'var(--db-accent)', strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-[var(--db-text-muted)]">
                Not enough data yet.
              </p>
            )}
          </div>

          {/* 2. Sleep & Screen Time */}
          {hasSleepOrScreen && (
            <div className="db-card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--db-text)]">
                    Sleep &amp; Screen Time
                  </h3>
                  <p className="text-xs text-[var(--db-text-muted)]">Daily hours</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[var(--db-text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--db-accent)' }}
                    />
                    Sleep
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--db-status-warn)' }}
                    />
                    Screen
                  </span>
                </div>
              </div>
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--db-border)"
                    />
                    <XAxis
                      dataKey="label"
                      interval={xTickInterval}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip valueFormatter={(val) => `${val.toFixed(1)}h`} />
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="sleepHours"
                      name="Sleep"
                      stroke="var(--db-accent)"
                      strokeWidth={2.2}
                      connectNulls
                      dot={range === 'weekly' ? { r: 3, fill: 'var(--db-accent)', strokeWidth: 0 } : false}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="screenHours"
                      name="Screen"
                      stroke="var(--db-status-warn)"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      connectNulls
                      dot={range === 'weekly' ? { r: 2.5, fill: 'var(--db-status-warn)', strokeWidth: 0 } : false}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 3. Mood, Energy & Stress */}
          {hasMind && (
            <div className="db-card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--db-text)]">
                    Mood, Energy &amp; Stress
                  </h3>
                  <p className="text-xs text-[var(--db-text-muted)]">1–5 daily check-in</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[var(--db-text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--db-accent)' }}
                    />
                    Mood
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--db-status-warn)' }}
                    />
                    Energy
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--db-status-low)' }}
                    />
                    Stress
                  </span>
                </div>
              </div>
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--db-border)"
                    />
                    <XAxis
                      dataKey="label"
                      interval={xTickInterval}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[1, 5]}
                      ticks={[1, 2, 3, 4, 5]}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip valueFormatter={(val) => `${val} / 5`} />
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="mood"
                      name="Mood"
                      stroke="var(--db-accent)"
                      strokeWidth={2.2}
                      connectNulls
                      dot={range === 'weekly' ? { r: 2.5, fill: 'var(--db-accent)', strokeWidth: 0 } : false}
                    />
                    <Line
                      type="monotone"
                      dataKey="energy"
                      name="Energy"
                      stroke="var(--db-status-warn)"
                      strokeWidth={2}
                      connectNulls
                      dot={range === 'weekly' ? { r: 2.5, fill: 'var(--db-status-warn)', strokeWidth: 0 } : false}
                    />
                    <Line
                      type="monotone"
                      dataKey="stress"
                      name="Stress"
                      stroke="var(--db-status-low)"
                      strokeWidth={1.8}
                      strokeDasharray="4 3"
                      connectNulls
                      dot={range === 'weekly' ? { r: 2, fill: 'var(--db-status-low)', strokeWidth: 0 } : false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 4. Daily Spending */}
          {hasSpend && (
            <div className="db-card p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--db-text)]">Daily Spending</h3>
                  <p className="text-xs text-[var(--db-text-muted)]">
                    Budget cap {formatRupees(goals.dailyBudget)} / day
                  </p>
                </div>
                <span className="text-xs font-medium tabular-nums text-[var(--db-text-secondary)]">
                  Total {formatRupees(summary.totalSpent)}
                </span>
              </div>
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--db-border)"
                    />
                    <XAxis
                      dataKey="label"
                      interval={xTickInterval}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    {goals.dailyBudget > 0 && (
                      <ReferenceLine
                        y={goals.dailyBudget}
                        stroke="var(--db-status-warn)"
                        strokeDasharray="4 4"
                      />
                    )}
                    <Tooltip
                      content={
                        <ChartTooltip valueFormatter={(val) => formatRupees(val)} />
                      }
                    />
                    <Bar
                      dataKey="spent"
                      name="Spent"
                      fill="var(--db-accent)"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={range === 'weekly' ? 28 : 12}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 5. Movement / Gym */}
          {hasGym && (
            <div className="db-card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--db-text)]">Movement</h3>
                  <p className="text-xs text-[var(--db-text-muted)]">
                    Active workout minutes · goal {goals.gymDaysPerWeek} days/week
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium">
                  <span
                    className="rounded-full px-2 py-0.5 tabular-nums"
                    style={{
                      backgroundColor: 'var(--db-accent-soft)',
                      color: 'var(--db-accent)',
                    }}
                  >
                    {summary.workoutDays} active
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 tabular-nums text-[var(--db-text-secondary)]"
                    style={{ backgroundColor: 'var(--db-bg-subtle)' }}
                  >
                    {summary.restDays} rest
                  </span>
                </div>
              </div>
              <div className="h-[180px] w-full md:h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={points} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--db-border)"
                    />
                    <XAxis
                      dataKey="label"
                      interval={xTickInterval}
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--db-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) =>
                            val === 0 ? 'Rest day' : `${val} min`
                          }
                        />
                      }
                    />
                    <Bar
                      dataKey="gymMinutes"
                      name="Movement"
                      fill="var(--db-accent)"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={range === 'weekly' ? 28 : 12}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
