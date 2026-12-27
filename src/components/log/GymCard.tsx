import { useState } from 'react';
import { Leaf } from 'lucide-react';
import type { GymLog, UserGoals } from '../../types';
import { NumberStepper } from '../NumberStepper';
import { AREA_META, CalmSlider, CollapsibleLogCard } from './shared';

export interface GymCardProps {
  gym: GymLog;
  goals: UserGoals;
  onChange: (gym: GymLog) => void;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

const DURATION_CHIPS = [15, 30, 45, 60, 90];
const WORKOUT_TYPES = ['Strength', 'Cardio', 'Yoga', 'Walk', 'Sports', 'Mobility'];

export function GymCard({ gym, goals, onChange, expanded, onToggle, id }: GymCardProps) {
  const meta = AREA_META.gym;
  const [burstKey, setBurstKey] = useState(0);
  const isLogged = gym.isRestDay || (gym.minutes !== null && gym.minutes > 0);
  const summary = gym.isRestDay
    ? 'Rest day'
    : gym.minutes && gym.minutes > 0
      ? `${gym.minutes}m${gym.workoutType ? ` · ${gym.workoutType}` : ''}`
      : 'Not logged yet';

  const miniProgress = gym.isRestDay
    ? 0.82
    : gym.minutes && gym.minutes > 0
      ? Math.min(1, gym.minutes / 45)
      : 0;

  function toggleRestDay() {
    onChange({ ...gym, isRestDay: !gym.isRestDay });
    setBurstKey((k) => k + 1);
  }

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="gym"
      title="Gym & movement"
      summary={summary}
      isLogged={isLogged}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={miniProgress}
      burstKey={burstKey}
    >
      <div className="space-y-4">
        {/* Prominent Rest day toggle */}
        <button
          type="button"
          onClick={toggleRestDay}
          aria-pressed={gym.isRestDay}
          className="db-touch db-press flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors"
          style={{
            backgroundColor: gym.isRestDay ? meta.softTint : 'var(--db-bg-subtle)',
            border: `1px solid ${gym.isRestDay ? meta.tint : 'var(--db-border-strong)'}`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <Leaf
              className="h-4.5 w-4.5"
              style={{ color: gym.isRestDay ? meta.tint : 'var(--db-text-muted)' }}
            />
            <div>
              <p
                className="text-[14px] font-semibold"
                style={{ color: gym.isRestDay ? meta.tint : 'var(--db-text)' }}
              >
                Rest day
              </p>
              <p className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
                Goal: {goals.gymDaysPerWeek} active days / week
              </p>
            </div>
          </div>
          <span
            className="flex h-7 w-12 items-center rounded-full p-0.5 transition-colors"
            style={{
              backgroundColor: gym.isRestDay ? meta.tint : 'var(--db-border-strong)',
              justifyContent: gym.isRestDay ? 'flex-end' : 'flex-start',
            }}
            aria-hidden="true"
          >
            <span
              className="h-6 w-6 rounded-full shadow-sm transition-transform"
              style={{ backgroundColor: 'var(--db-surface)' }}
            />
          </span>
        </button>

        {gym.isRestDay ? (
          <div
            className="animate-fade-in rounded-xl px-4 py-3.5 text-[13px] leading-relaxed"
            style={{
              backgroundColor: 'var(--db-bg-subtle)',
              border: '1px solid var(--db-border)',
              color: 'var(--db-text-secondary)',
            }}
          >
            Recovery is part of consistency. Take it easy today — gentle stretching or a short walk
            is always optional.
          </div>
        ) : (
          <div className="animate-fade-in space-y-4">
            {/* Duration quick chips + stepper */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
                  Duration
                </span>
                <NumberStepper
                  value={gym.minutes ?? 0}
                  onChange={(v) => {
                    onChange({ ...gym, minutes: v === 0 ? null : v });
                    setBurstKey((k) => k + 1);
                  }}
                  min={0}
                  max={360}
                  step={5}
                  unit="min"
                  size="sm"
                  ariaLabel="Custom workout minutes"
                />
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Workout duration presets">
                {DURATION_CHIPS.map((mins) => {
                  const active = gym.minutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        onChange({ ...gym, minutes: mins });
                        setBurstKey((k) => k + 1);
                      }}
                      aria-pressed={active}
                      className="db-touch db-press db-btn-pill rounded-xl px-3.5 text-[13px] font-medium tabular-nums"
                      style={{
                        backgroundColor: active ? meta.softTint : 'var(--db-bg-subtle)',
                        border: `1px solid ${active ? meta.tint : 'var(--db-border)'}`,
                        color: active ? meta.tint : 'var(--db-text-secondary)',
                      }}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>

              <CalmSlider
                value={gym.minutes ?? 0}
                min={0}
                max={150}
                step={5}
                onChange={(v) => {
                  onChange({ ...gym, minutes: v === 0 ? null : v });
                  setBurstKey((k) => k + 1);
                }}
                color={meta.tint}
                ariaLabel="Workout duration in minutes"
              />
            </div>

            {/* Workout type chips + optional custom input */}
            <div className="space-y-2">
              <span className="text-[13px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
                Workout type
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Workout type presets">
                {WORKOUT_TYPES.map((type) => {
                  const active = gym.workoutType.toLowerCase() === type.toLowerCase();
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        onChange({
                          ...gym,
                          workoutType: active ? '' : type,
                        });
                        setBurstKey((k) => k + 1);
                      }}
                      aria-pressed={active}
                      className="db-touch db-press db-btn-pill rounded-xl px-3.5 text-[13px] font-medium"
                      style={{
                        backgroundColor: active ? meta.softTint : 'var(--db-bg-subtle)',
                        border: `1px solid ${active ? meta.tint : 'var(--db-border)'}`,
                        color: active ? meta.tint : 'var(--db-text-secondary)',
                      }}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={gym.workoutType}
                onChange={(e) => onChange({ ...gym, workoutType: e.target.value })}
                placeholder="Or type custom (e.g. Badminton, Push day)"
                aria-label="Custom workout type"
                className="db-input text-[14px]"
              />
            </div>
          </div>
        )}
      </div>
    </CollapsibleLogCard>
  );
}
