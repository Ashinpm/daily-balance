import { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';
import type { DailyLog, DateKey, UserGoals } from '../types';
import { formatDisplayDate, getTodayKey, parseLocalDateKey } from '../utils/dates';
import type { FoodEstimateResult } from '../utils/foodEstimator';
import { calculateDayScore, getScoreTier } from '../utils/scoring';
import { DailyLogEditor } from './log/DailyLogEditor';
import { AREA_META, AREA_ORDER, countLoggedAreas } from './log/shared';

export interface DayDetailModalProps {
  date: DateKey;
  log: DailyLog;
  goals: UserGoals;
  onChangeLog: (next: DailyLog) => void;
  onClose: () => void;
  onEstimateFood?: (text: string) => Promise<FoodEstimateResult | null>;
}

export function DayDetailModal({
  date,
  log,
  goals,
  onChangeLog,
  onClose,
  onEstimateFood,
}: DayDetailModalProps) {
  const titleId = useId();
  const [showBreakdown, setShowBreakdown] = useState(false);

  const breakdown = useMemo(() => calculateDayScore(log, goals), [log, goals]);
  const tier = useMemo(
    () => getScoreTier(breakdown.total, breakdown.dataCompleteness),
    [breakdown.total, breakdown.dataCompleteness]
  );
  const loggedCount = useMemo(() => countLoggedAreas(log), [log]);

  const today = getTodayKey();
  const displayTitle = formatDisplayDate(date, today);
  const fullDateLabel = useMemo(() => {
    return parseLocalDateKey(date).toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [date]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 animate-overlay-in"
      style={{ backgroundColor: 'var(--db-overlay)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border sm:rounded-2xl animate-slide-up"
        style={{
          backgroundColor: 'var(--db-bg)',
          borderColor: 'var(--db-border-strong)',
        }}
      >
        {/* Header */}
        <header
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3.5"
          style={{
            backgroundColor: 'var(--db-surface)',
            borderColor: 'var(--db-border)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={titleId}
                className="text-base font-semibold tracking-tight text-[var(--db-text)]"
              >
                {displayTitle}
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
                style={{
                  backgroundColor: tier.bgTint,
                  color: tier.color,
                }}
              >
                {breakdown.dataCompleteness > 0 ? `${breakdown.total} · ${tier.label}` : tier.label}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--db-text-secondary)]">
              {fullDateLabel} · {loggedCount} of {AREA_ORDER.length} logged
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close day detail"
            className="db-touch db-press inline-flex shrink-0 items-center justify-center rounded-xl border border-[var(--db-border)] bg-[var(--db-bg-subtle)] text-[var(--db-text-secondary)] hover:text-[var(--db-text)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 safe-bottom">
          {/* Collapsible area score breakdown */}
          <div className="db-card overflow-hidden">
            <button
              type="button"
              aria-expanded={showBreakdown}
              onClick={() => setShowBreakdown((prev) => !prev)}
              className="db-touch db-press flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-[var(--db-text)]">
                  Score breakdown
                </p>
                <p className="text-xs text-[var(--db-text-secondary)]">
                  {breakdown.dataCompleteness > 0
                    ? `Based on ${Math.round(breakdown.dataCompleteness * AREA_ORDER.length)} of ${AREA_ORDER.length} areas`
                    : 'Log any area below to compute this day’s score'}
                </p>
              </div>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[var(--db-text-muted)] transition-transform duration-200"
                style={{ transform: showBreakdown ? 'rotate(180deg)' : 'rotate(0deg)' }}
                aria-hidden="true"
              />
            </button>

            {showBreakdown && (
              <div
                className="space-y-2.5 border-t px-4 py-3 animate-fade-in"
                style={{ borderColor: 'var(--db-border)' }}
              >
                {AREA_ORDER.map((area) => {
                  const detail = breakdown.areas[area];
                  const meta = AREA_META[area];
                  const areaTier = getScoreTier(detail.score, detail.score === null ? 0 : 1);
                  return (
                    <div key={area} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[var(--db-text)]">
                          {meta.label}
                          <span className="ml-1.5 text-[11px] font-normal text-[var(--db-text-muted)]">
                            {detail.weight}%
                          </span>
                        </span>
                        <span
                          className="font-semibold tabular-nums"
                          style={{ color: detail.score === null ? 'var(--db-text-muted)' : areaTier.color }}
                        >
                          {detail.score === null ? '—' : detail.score}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--db-border-strong)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${detail.score ?? 0}%`,
                            backgroundColor: areaTier.color,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--db-text-secondary)] leading-snug">
                        {detail.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Embedded live-saving DailyLogEditor */}
          <DailyLogEditor
            log={log}
            goals={goals}
            onChange={onChangeLog}
            onEstimateFood={onEstimateFood}
            compact
          />
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
