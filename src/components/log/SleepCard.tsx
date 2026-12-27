import { useState } from 'react';
import type { SleepLog, UserGoals } from '../../types';
import { formatHours, getSleepHours } from '../../utils/dates';
import { AREA_META, CollapsibleLogCard, ProgressBar } from './shared';

export interface SleepCardProps {
  sleep: SleepLog;
  goals: UserGoals;
  onChange: (sleep: SleepLog) => void;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

const QUALITY_OPTIONS = [
  { value: 1, label: 'Poor' },
  { value: 2, label: 'Fair' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
];

export function SleepCard({ sleep, goals, onChange, expanded, onToggle, id }: SleepCardProps) {
  const meta = AREA_META.sleep;
  const [burstKey, setBurstKey] = useState(0);
  const durationHours = getSleepHours(sleep);
  const isLogged = Boolean(sleep.bedtime || sleep.wakeTime || sleep.quality !== null);

  const summaryParts: string[] = [];
  if (durationHours !== null) summaryParts.push(formatHours(durationHours));
  if (sleep.quality !== null) summaryParts.push(`${sleep.quality}/5`);
  const summary = summaryParts.length > 0 ? summaryParts.join(' · ') : 'Not logged yet';

  const shortSleep = durationHours !== null && durationHours < goals.sleepHours - 1;
  const miniProgress = durationHours !== null && goals.sleepHours > 0
    ? durationHours / goals.sleepHours
    : 0;

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="sleep"
      title="Sleep"
      summary={summary}
      isLogged={isLogged}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={miniProgress}
      burstKey={burstKey}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className="text-[12px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
              Bedtime
            </span>
            <input
              type="time"
              value={sleep.bedtime ?? ''}
              onChange={(e) => {
                onChange({ ...sleep, bedtime: e.target.value || null });
                setBurstKey((k) => k + 1);
              }}
              className="db-input text-[15px] tabular-nums"
              aria-label="Bedtime"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[12px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
              Wake time
            </span>
            <input
              type="time"
              value={sleep.wakeTime ?? ''}
              onChange={(e) => {
                onChange({ ...sleep, wakeTime: e.target.value || null });
                setBurstKey((k) => k + 1);
              }}
              className="db-input text-[15px] tabular-nums"
              aria-label="Wake time"
            />
          </label>
        </div>

        {/* Live computed duration */}
        <div
          className="space-y-2 rounded-xl p-3"
          style={{
            backgroundColor: 'var(--db-bg-subtle)',
            border: '1px solid var(--db-border)',
          }}
        >
          <div className="flex items-baseline justify-between">
            <span className="text-[13px]" style={{ color: 'var(--db-text-secondary)' }}>
              Sleep duration
            </span>
            <span className="text-[16px] font-semibold tabular-nums" data-testid="sleep-duration">
              {durationHours !== null ? formatHours(durationHours) : '—'}{' '}
              <span className="text-[12px] font-normal" style={{ color: 'var(--db-text-muted)' }}>
                / {formatHours(goals.sleepHours)} goal
              </span>
            </span>
          </div>
          <ProgressBar
            value={durationHours ?? 0}
            max={goals.sleepHours}
            tone={shortSleep ? 'warn' : 'accent'}
            color={meta.tint}
            label="Sleep duration vs goal"
          />
        </div>

        {/* Quality 1–5 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
              Sleep quality
            </span>
            {sleep.quality !== null && (
              <span className="text-[12px] font-medium" style={{ color: meta.tint }}>
                {QUALITY_OPTIONS.find((q) => q.value === sleep.quality)?.label} ({sleep.quality}/5)
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Sleep quality">
            {QUALITY_OPTIONS.map((option) => {
              const active = sleep.quality === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange({
                      ...sleep,
                      quality: active ? null : option.value,
                    });
                    setBurstKey((k) => k + 1);
                  }}
                  aria-pressed={active}
                  className="db-touch db-press flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-center transition-all duration-150 hover:scale-[1.02]"
                  style={{
                    backgroundColor: active ? meta.softTint : 'var(--db-bg-subtle)',
                    border: `1px solid ${active ? meta.tint : 'var(--db-border)'}`,
                    color: active ? meta.tint : 'var(--db-text-secondary)',
                  }}
                >
                  <span className="text-[15px] font-semibold leading-none tabular-nums">
                    {option.value}
                  </span>
                  <span className="text-[11px] leading-tight">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </CollapsibleLogCard>
  );
}
