import { useState } from 'react';
import type { ScreenTimeLog, UserGoals } from '../../types';
import { formatHours } from '../../utils/dates';
import { NumberStepper } from '../NumberStepper';
import { AREA_META, CalmSlider, CollapsibleLogCard, ProgressBar } from './shared';

export interface ScreenTimeCardProps {
  screenTime: ScreenTimeLog;
  goals: UserGoals;
  onChange: (screenTime: ScreenTimeLog) => void;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

export function ScreenTimeCard({
  screenTime,
  goals,
  onChange,
  expanded,
  onToggle,
  id,
}: ScreenTimeCardProps) {
  const meta = AREA_META.screen;
  const [burstKey, setBurstKey] = useState(0);
  const isLogged = screenTime.totalHours !== null || screenTime.socialHours !== null;
  const total = screenTime.totalHours ?? 0;
  const social = screenTime.socialHours ?? 0;

  const summary = !isLogged
    ? 'Not logged yet'
    : `Total ${formatHours(screenTime.totalHours)} · Social ${formatHours(screenTime.socialHours)}`;

  const totalOver = screenTime.totalHours !== null && screenTime.totalHours > goals.screenLimitHours;
  const socialOver = screenTime.socialHours !== null && screenTime.socialHours > goals.socialLimitHours;
  const socialExceedsTotal =
    screenTime.totalHours !== null &&
    screenTime.socialHours !== null &&
    screenTime.socialHours > screenTime.totalHours;

  const miniProgress = goals.screenLimitHours > 0 && screenTime.totalHours !== null
    ? screenTime.totalHours / goals.screenLimitHours
    : 0;

  function setTotal(v: number) {
    onChange({ ...screenTime, totalHours: v });
    setBurstKey((k) => k + 1);
  }

  function setSocial(v: number) {
    onChange({ ...screenTime, socialHours: v });
    setBurstKey((k) => k + 1);
  }

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="screen"
      title="Screen time"
      summary={summary}
      isLogged={isLogged}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={miniProgress}
      burstKey={burstKey}
    >
      <div className="space-y-5">
        {/* Total screen time */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[14px] font-medium">Total phone time</p>
              <p className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
                Goal: under {formatHours(goals.screenLimitHours)}
              </p>
            </div>
            <NumberStepper
              value={total}
              onChange={setTotal}
              min={0}
              max={16}
              step={0.5}
              unit="h"
              allowDecimal
              size="sm"
              ariaLabel="Total phone hours"
            />
          </div>

          <CalmSlider
            value={total}
            min={0}
            max={14}
            step={0.5}
            onChange={setTotal}
            color={totalOver ? 'var(--db-status-warn)' : meta.tint}
            ariaLabel="Total phone hours slider"
          />

          <ProgressBar
            value={total}
            max={goals.screenLimitHours}
            tone={totalOver ? 'warn' : 'accent'}
            color={meta.tint}
            label="Total screen time vs limit"
          />
        </div>

        {/* Social media time */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[14px] font-medium">Social media</p>
              <p className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
                Goal: under {formatHours(goals.socialLimitHours)}
              </p>
            </div>
            <NumberStepper
              value={social}
              onChange={setSocial}
              min={0}
              max={12}
              step={0.5}
              unit="h"
              allowDecimal
              size="sm"
              ariaLabel="Social media hours"
            />
          </div>

          <CalmSlider
            value={social}
            min={0}
            max={8}
            step={0.5}
            onChange={setSocial}
            color={socialOver ? 'var(--db-status-warn)' : meta.tint}
            ariaLabel="Social media hours slider"
          />

          <ProgressBar
            value={social}
            max={goals.socialLimitHours}
            tone={socialOver ? 'warn' : 'accent'}
            color={meta.tint}
            label="Social media time vs limit"
          />
        </div>

        {socialExceedsTotal && (
          <p
            className="rounded-xl px-3 py-2 text-[12px]"
            style={{
              backgroundColor: 'var(--db-status-warn-soft)',
              color: 'var(--db-status-warn)',
            }}
          >
            Social media time is higher than total phone time — double-check when convenient.
          </p>
        )}
      </div>
    </CollapsibleLogCard>
  );
}
