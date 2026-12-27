import { useState } from 'react';
import type { UserGoals, WorkLog } from '../../types';
import { formatHours } from '../../utils/dates';
import { NumberStepper } from '../NumberStepper';
import { AREA_META, CalmSlider, CollapsibleLogCard, ProgressBar } from './shared';

export interface WorkCardProps {
  work: WorkLog;
  goals: UserGoals;
  onChange: (work: WorkLog) => void;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

const PRESET_HOURS = [4, 6, 8, 9, 10];

export function WorkCard({ work, goals, onChange, expanded, onToggle, id }: WorkCardProps) {
  const meta = AREA_META.work;
  const [burstKey, setBurstKey] = useState(0);
  const isLogged = work.hours !== null;
  const hours = work.hours ?? 0;
  const overLimit = work.hours !== null && work.hours > goals.workLimitHours;
  const miniProgress = goals.workLimitHours > 0 && work.hours !== null
    ? work.hours / goals.workLimitHours
    : 0;

  const summary = !isLogged ? 'Not logged yet' : `${formatHours(work.hours)} logged`;

  function setHours(v: number) {
    onChange({ hours: v });
    setBurstKey((k) => k + 1);
  }

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="work"
      title="Work & study"
      summary={summary}
      isLogged={isLogged}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={miniProgress}
      burstKey={burstKey}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[14px] font-medium">Hours today</p>
            <p className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
              Healthy limit: {formatHours(goals.workLimitHours)}
            </p>
          </div>
          <NumberStepper
            value={hours}
            onChange={setHours}
            min={0}
            max={16}
            step={0.5}
            unit="h"
            allowDecimal
            size="sm"
            ariaLabel="Work or study hours"
          />
        </div>

        <CalmSlider
          value={hours}
          min={0}
          max={14}
          step={0.5}
          onChange={setHours}
          color={overLimit ? 'var(--db-status-warn)' : meta.tint}
          ariaLabel="Work or study hours slider"
        />

        <div className="flex flex-wrap gap-2" role="group" aria-label="Work hour presets">
          {PRESET_HOURS.map((preset) => {
            const active = work.hours === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setHours(preset)}
                aria-pressed={active}
                className="db-touch db-press db-btn-pill rounded-xl px-3.5 text-[13px] font-medium tabular-nums"
                style={{
                  backgroundColor: active ? meta.softTint : 'var(--db-bg-subtle)',
                  border: `1px solid ${active ? meta.tint : 'var(--db-border)'}`,
                  color: active ? meta.tint : 'var(--db-text-secondary)',
                }}
              >
                {preset}h
              </button>
            );
          })}
        </div>

        <ProgressBar
          value={hours}
          max={goals.workLimitHours}
          tone={overLimit ? 'warn' : 'accent'}
          color={meta.tint}
          label="Work hours vs daily limit"
        />

        {overLimit && (
          <p className="text-[12px]" style={{ color: 'var(--db-status-warn)' }}>
            {formatHours((work.hours ?? 0) - goals.workLimitHours)} past your usual limit — remember to wrap up and unwind.
          </p>
        )}
      </div>
    </CollapsibleLogCard>
  );
}
