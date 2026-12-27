import { useEffect, useState, type ReactNode } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { AreaKey, DailyLog, UserGoals } from '../types';
import { parseLocalDateKey } from '../utils/dates';
import type { FoodEstimateResult } from '../utils/foodEstimator';
import { DailyLogEditor } from '../components/log/DailyLogEditor';
import { AREA_META, AREA_ORDER, countLoggedAreas, isAreaLogged } from '../components/log/shared';

export interface TodayScreenProps {
  log: DailyLog;
  goals: UserGoals;
  sampleDataActive?: boolean;
  onClearSampleData?: () => void;
  onChangeLog: (log: DailyLog) => void;
  onEstimateFood?: (text: string) => Promise<FoodEstimateResult | null>;
  scoreSlot?: ReactNode;
  streaksSlot?: ReactNode;
  insightsSlot?: ReactNode;
  nudgesSlot?: ReactNode;
  /** Optional external signal to expand and scroll to a specific log area card. */
  focusArea?: { area: AreaKey; seq: number } | null;
}

function formatTodayHeader(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function TodayScreen({
  log,
  goals,
  sampleDataActive = false,
  onClearSampleData,
  onChangeLog,
  onEstimateFood,
  scoreSlot,
  streaksSlot,
  insightsSlot,
  nudgesSlot,
  focusArea: externalFocusArea = null,
}: TodayScreenProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [focusArea, setFocusArea] = useState<{ area: AreaKey; seq: number } | null>(null);

  useEffect(() => {
    if (externalFocusArea) {
      setFocusArea(externalFocusArea);
    }
  }, [externalFocusArea]);

  const loggedCount = countLoggedAreas(log);
  const formattedDate = formatTodayHeader(log.date);
  const greeting = getGreeting();

  function jumpToArea(area: AreaKey) {
    setFocusArea((prev) => ({ area, seq: (prev?.seq ?? 0) + 1 }));
  }

  return (
    <div className="w-full space-y-5 pb-nav-safe pt-4 md:pt-5 safe-top">
      {/* Sample data discreet notice */}
      {sampleDataActive && !bannerDismissed && (
        <div
          className="animate-fade-in flex items-center justify-between gap-2 rounded-2xl px-4 py-2 text-[12px]"
          style={{
            backgroundColor: 'var(--db-surface)',
            border: '1px solid var(--db-border-strong)',
            color: 'var(--db-text-secondary)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--db-accent)' }} />
            <span className="truncate">
              Showing sample data
              {!onClearSampleData && ' · Clear in Settings'}
            </span>
          </div>
          <div className="flex shrink-0 items-center">
            {onClearSampleData && (
              <button
                type="button"
                onClick={onClearSampleData}
                className="db-touch db-press inline-flex items-center justify-center rounded-lg px-2.5 text-[12px] font-medium"
                style={{ color: 'var(--db-accent)' }}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss sample data notice"
              className="db-touch db-press flex items-center justify-center rounded-lg"
              style={{ color: 'var(--db-text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Stage 3 in-app nudges slot */}
      {nudgesSlot}

      {/* Horizontal header row */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div className="space-y-0.5">
          <p
            className="text-[12px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--db-accent)' }}
          >
            {greeting}
          </p>
          <h1 className="text-[24px] font-bold leading-tight tracking-tight md:text-[28px]">
            {formattedDate}
          </h1>
        </div>
        <div
          className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium tabular-nums"
          style={{
            backgroundColor: 'var(--db-surface)',
            border: '1px solid var(--db-border-strong)',
            color: 'var(--db-text-secondary)',
          }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: 'var(--db-accent)',
              boxShadow: '0 0 8px var(--db-accent)',
            }}
          />
          {loggedCount} of {AREA_ORDER.length} areas logged
        </div>
      </header>

      {/* Top bento grid: Score ring (left) + Streaks & Top 3 Improvements (right) */}
      {scoreSlot ? (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          <div className="lg:col-span-4">{scoreSlot}</div>
          <div className="flex flex-col justify-between gap-3.5 lg:col-span-8">
            {streaksSlot}
            {insightsSlot}
          </div>
        </div>
      ) : (
        <div className="db-card animate-fade-in space-y-3 p-5">
          <p className="text-[14px] tabular-nums" style={{ color: 'var(--db-text-secondary)' }}>
            {loggedCount} of {AREA_ORDER.length} areas logged today
          </p>
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--db-border-strong)' }}
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${(loggedCount / AREA_ORDER.length) * 100}%`,
                backgroundColor: 'var(--db-accent)',
              }}
            />
          </div>
        </div>
      )}

      {/* Quick-jump area pills with category tints */}
      <nav
        aria-label="Jump to log area"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
      >
        {AREA_ORDER.map((area) => {
          const logged = isAreaLogged(log, area);
          const meta = AREA_META[area];
          const Icon = meta.icon;
          return (
            <button
              key={area}
              type="button"
              onClick={() => jumpToArea(area)}
              className="db-touch db-press db-btn-pill inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-all"
              style={{
                backgroundColor: logged ? meta.softTint : 'var(--db-surface)',
                border: `1px solid ${logged ? meta.borderTint : 'var(--db-border-strong)'}`,
                color: logged ? meta.tint : 'var(--db-text-secondary)',
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{meta.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* 7 daily logging cards in compact horizontal bento grid */}
      <DailyLogEditor
        log={log}
        goals={goals}
        onChange={onChangeLog}
        onEstimateFood={onEstimateFood}
        focusArea={focusArea}
      />
    </div>
  );
}
