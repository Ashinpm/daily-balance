import { ArrowRight, Dumbbell, Flame, HelpCircle, Moon, Sparkles } from 'lucide-react';
import type { AreaKey, DayScoreBreakdown } from '../types';
import {
  getScoreTier,
  type ImprovementSuggestion,
  type StreakSummary,
} from '../utils/scoring';
import { AREA_META, AREA_ORDER } from './log/shared';

export interface DailyScoreCardProps {
  breakdown: DayScoreBreakdown;
  loggedCount: number;
  onShowExplanation?: () => void;
}

export function DailyScoreCard({
  breakdown,
  loggedCount,
  onShowExplanation,
}: DailyScoreCardProps) {
  const tier = getScoreTier(breakdown.total, breakdown.dataCompleteness);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const pct = breakdown.dataCompleteness > 0 ? Math.min(100, Math.max(0, breakdown.total)) : 0;
  const dashOffset = circumference * (1 - pct / 100);
  const isPartial = loggedCount > 0 && loggedCount < AREA_ORDER.length;

  return (
    <section
      className="db-card db-card-interactive animate-fade-in relative flex h-full flex-col justify-between gap-4 overflow-hidden p-5"
      aria-label="Daily balance score"
    >
      {/* Subtle ambient glow behind the ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -top-8 h-36 w-36 rounded-full blur-3xl opacity-25"
        style={{ backgroundColor: tier.color }}
      />

      <div className="relative z-10 flex items-center gap-5">
        {/* Ring */}
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 104 104"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={
              loggedCount === 0
                ? 'No daily score yet'
                : `Daily balance score ${breakdown.total} out of 100, ${tier.label}`
            }
          >
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke="var(--db-border-strong)"
              strokeWidth="8.5"
            />
            {loggedCount > 0 && (
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke={tier.color}
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700 ease-out"
                style={{
                  filter: `drop-shadow(0 0 8px ${tier.color})`,
                }}
              />
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[30px] font-bold leading-none tabular-nums tracking-tight">
              {loggedCount === 0 ? '—' : breakdown.total}
            </span>
            <span className="mt-1 text-[11px] font-medium" style={{ color: 'var(--db-text-muted)' }}>
              / 100
            </span>
          </div>
        </div>

        {/* Summary text */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
              style={{
                backgroundColor: tier.bgTint,
                color: tier.color,
                border: `1px solid ${tier.bgTint}`,
              }}
            >
              {tier.label}
            </span>
            {onShowExplanation && (
              <button
                type="button"
                onClick={onShowExplanation}
                aria-label="How the score works"
                className="db-touch db-press -my-2 inline-flex items-center gap-1 rounded-lg px-1.5 text-[12px] transition-colors hover:text-[var(--db-accent)]"
                style={{ color: 'var(--db-text-muted)' }}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>How it works</span>
              </button>
            )}
          </div>

          <p className="text-[14px] leading-snug" style={{ color: 'var(--db-text-secondary)' }}>
            {loggedCount === 0
              ? 'Tap any card below to see your live score.'
              : isPartial
                ? `Based on ${loggedCount} of ${AREA_ORDER.length} areas logged so far.`
                : 'All 7 areas logged today — nicely done.'}
          </p>
        </div>
      </div>

      {/* Compact 7-area mini bars tinted per category */}
      <div className="relative z-10 grid grid-cols-7 gap-1.5 pt-1" aria-label="Area score breakdown">
        {AREA_ORDER.map((area) => {
          const detail = breakdown.areas[area];
          const meta = AREA_META[area];
          const heightPct = detail.score !== null ? Math.max(14, detail.score) : 0;
          return (
            <div
              key={area}
              className="flex flex-col items-center gap-1"
              title={`${meta.label}: ${detail.reason}`}
            >
              <div
                className="flex h-11 w-full items-end overflow-hidden rounded-lg p-0.5"
                style={{ backgroundColor: 'var(--db-bg-subtle)' }}
              >
                {detail.score !== null && (
                  <div
                    className="w-full rounded-md transition-all duration-500 ease-out"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: meta.tint,
                      opacity: detail.score >= 70 ? 1 : 0.72,
                    }}
                  />
                )}
              </div>
              <span
                className="text-[10px] font-medium leading-none"
                style={{ color: detail.score !== null ? 'var(--db-text-secondary)' : 'var(--db-text-muted)' }}
              >
                {meta.shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export interface StreaksBarProps {
  streaks: StreakSummary;
}

export function StreaksBar({ streaks }: StreaksBarProps) {
  const items = [
    {
      key: 'logging',
      label: 'Logging',
      value: streaks.loggingStreak,
      icon: Flame,
      color: '#F59E0B',
      soft: 'rgba(245, 158, 11, 0.14)',
    },
    {
      key: 'sleep',
      label: 'Sleep',
      value: streaks.sleepStreak,
      icon: Moon,
      color: '#818CF8',
      soft: 'rgba(129, 140, 248, 0.15)',
    },
    {
      key: 'movement',
      label: 'Movement',
      value: streaks.movementStreak,
      icon: Dumbbell,
      color: '#FB7185',
      soft: 'rgba(251, 113, 133, 0.14)',
    },
    {
      key: 'balance',
      label: 'Balance 70+',
      value: streaks.balanceStreak,
      icon: Sparkles,
      color: 'var(--db-accent)',
      soft: 'var(--db-accent-soft)',
    },
  ];

  return (
    <section
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
      aria-label="Current streaks"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.value > 0;
        return (
          <div
            key={item.key}
            className="db-card db-card-interactive flex items-center gap-3 px-3.5 py-3"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: active ? item.soft : 'var(--db-bg-subtle)',
                color: active ? item.color : 'var(--db-text-muted)',
              }}
            >
              <Icon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[16px] font-bold leading-tight tabular-nums">
                {item.value}d
              </p>
              <p className="truncate text-[11px] font-medium" style={{ color: 'var(--db-text-muted)' }}>
                {item.label}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

export interface TopImprovementsCardProps {
  items: ImprovementSuggestion[];
  onJumpToArea?: (area: AreaKey) => void;
}

export function TopImprovementsCard({ items, onJumpToArea }: TopImprovementsCardProps) {
  if (items.length === 0) {
    return (
      <section className="db-card p-4" aria-label="Top improvements">
        <p className="text-[14px] font-semibold">Balanced so far</p>
        <p className="mt-1 text-[13px]" style={{ color: 'var(--db-text-secondary)' }}>
          Everything you&apos;ve logged today is right on track. Keep it easy and steady.
        </p>
      </section>
    );
  }

  return (
    <section className="db-card space-y-2.5 p-4" aria-label="Top 3 to improve today">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[14px] font-semibold tracking-tight">Top {items.length} to improve today</h2>
        <span className="text-[11px]" style={{ color: 'var(--db-text-muted)' }}>
          From your logs
        </span>
      </div>

      <ul className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {items.map((item) => {
          const meta = AREA_META[item.area];
          const Icon = meta.icon;
          const content = (
            <div className="flex h-full items-start gap-2.5">
              <span
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: meta.softTint,
                  color: meta.tint,
                }}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[13px] font-semibold leading-snug">{item.title}</p>
                <p className="text-[12px] leading-snug" style={{ color: 'var(--db-text-secondary)' }}>
                  {item.reason}
                </p>
                <p className="text-[11px] leading-snug" style={{ color: 'var(--db-text-muted)' }}>
                  {item.action}
                </p>
              </div>
              {onJumpToArea && (
                <ArrowRight
                  className="mt-1.5 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                  style={{ color: meta.tint }}
                />
              )}
            </div>
          );

          return (
            <li key={item.id} className="h-full">
              {onJumpToArea ? (
                <button
                  type="button"
                  onClick={() => onJumpToArea(item.area)}
                  className="group db-touch db-press block h-full w-full rounded-xl p-3 text-left transition-all duration-200 hover:border-[var(--db-accent-border)]"
                  style={{
                    backgroundColor: 'var(--db-bg-subtle)',
                    border: '1px solid var(--db-border)',
                  }}
                >
                  {content}
                </button>
              ) : (
                <div
                  className="h-full rounded-xl p-3"
                  style={{
                    backgroundColor: 'var(--db-bg-subtle)',
                    border: '1px solid var(--db-border)',
                  }}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
