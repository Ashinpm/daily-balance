import { useState, type ReactNode } from 'react';
import {
  Briefcase,
  ChevronDown,
  Dumbbell,
  Heart,
  Moon,
  Smartphone,
  Utensils,
  Wallet,
} from 'lucide-react';
import type { AreaKey, DailyLog } from '../../types';
import { CategoryEffect } from './CategoryEffect';

export interface AreaMeta {
  key: AreaKey;
  label: string;
  shortLabel: string;
  icon: typeof Utensils;
  tint: string;
  softTint: string;
  borderTint: string;
}

export const AREA_ORDER: AreaKey[] = [
  'food',
  'sleep',
  'screen',
  'gym',
  'money',
  'mind',
  'work',
];

export const AREA_META: Record<AreaKey, AreaMeta> = {
  food: {
    key: 'food',
    label: 'Food',
    shortLabel: 'Food',
    icon: Utensils,
    tint: '#F59E0B',
    softTint: 'rgba(245, 158, 11, 0.14)',
    borderTint: 'rgba(245, 158, 11, 0.32)',
  },
  sleep: {
    key: 'sleep',
    label: 'Sleep',
    shortLabel: 'Sleep',
    icon: Moon,
    tint: '#818CF8',
    softTint: 'rgba(129, 140, 248, 0.15)',
    borderTint: 'rgba(129, 140, 248, 0.34)',
  },
  screen: {
    key: 'screen',
    label: 'Screen time',
    shortLabel: 'Screen',
    icon: Smartphone,
    tint: '#38BDF8',
    softTint: 'rgba(56, 189, 248, 0.14)',
    borderTint: 'rgba(56, 189, 248, 0.32)',
  },
  gym: {
    key: 'gym',
    label: 'Movement',
    shortLabel: 'Gym',
    icon: Dumbbell,
    tint: '#FB7185',
    softTint: 'rgba(251, 113, 133, 0.14)',
    borderTint: 'rgba(251, 113, 133, 0.32)',
  },
  money: {
    key: 'money',
    label: 'Spending',
    shortLabel: 'Money',
    icon: Wallet,
    tint: '#34D399',
    softTint: 'rgba(52, 211, 153, 0.14)',
    borderTint: 'rgba(52, 211, 153, 0.32)',
  },
  mind: {
    key: 'mind',
    label: 'Mind',
    shortLabel: 'Mind',
    icon: Heart,
    tint: '#C084FC',
    softTint: 'rgba(192, 132, 252, 0.14)',
    borderTint: 'rgba(192, 132, 252, 0.32)',
  },
  work: {
    key: 'work',
    label: 'Work & study',
    shortLabel: 'Work',
    icon: Briefcase,
    tint: 'var(--db-accent)',
    softTint: 'var(--db-accent-soft)',
    borderTint: 'var(--db-accent-border)',
  },
};

export function createItemId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isAreaLogged(log: DailyLog, area: AreaKey): boolean {
  switch (area) {
    case 'food':
      return log.food.length > 0;
    case 'sleep':
      return Boolean(log.sleep.bedtime || log.sleep.wakeTime || log.sleep.quality !== null);
    case 'screen':
      return log.screenTime.totalHours !== null || log.screenTime.socialHours !== null;
    case 'gym':
      return log.gym.isRestDay || (log.gym.minutes !== null && log.gym.minutes > 0);
    case 'money':
      return log.expenses.length > 0;
    case 'mind':
      return (
        log.mind.mood !== null ||
        log.mind.stress !== null ||
        log.mind.energy !== null ||
        log.mind.note.trim().length > 0
      );
    case 'work':
      return log.work.hours !== null;
  }
}

export function countLoggedAreas(log: DailyLog): number {
  return AREA_ORDER.reduce((count, area) => count + (isAreaLogged(log, area) ? 1 : 0), 0);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

export interface ProgressBarProps {
  value: number;
  max: number;
  tone?: 'accent' | 'warn' | 'low';
  color?: string;
  label?: string;
}

export function ProgressBar({ value, max, tone = 'accent', color, label }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  const fillColor =
    tone === 'warn'
      ? 'var(--db-status-warn)'
      : tone === 'low'
        ? 'var(--db-status-low)'
        : color ?? 'var(--db-accent)';

  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full"
      style={{ backgroundColor: 'var(--db-border-strong)' }}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(safeMax)}
    >
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{ width: `${pct}%`, backgroundColor: fillColor }}
      />
    </div>
  );
}

export interface CalmSliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  color?: string;
}

export function CalmSlider({
  value,
  min,
  max,
  step,
  onChange,
  ariaLabel,
  color,
}: CalmSliderProps) {
  const safeMax = max > min ? max : min + 1;
  const pct = Math.min(100, Math.max(0, ((value - min) / (safeMax - min)) * 100));
  const fill = color ?? 'var(--db-accent)';

  return (
    <div className="relative flex h-11 w-full items-center">
      <div
        className="pointer-events-none h-2 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--db-border-strong)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-150"
          style={{ width: `${pct}%`, backgroundColor: fill }}
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampNumber(value, min, max)}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={ariaLabel}
        className="absolute inset-0 h-11 w-full cursor-pointer opacity-0"
      />
      <div
        className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 rounded-full border-2 shadow-sm transition-all duration-150"
        style={{
          left: `${pct}%`,
          backgroundColor: 'var(--db-surface)',
          borderColor: fill,
          boxShadow: `0 0 0 4px color-mix(in srgb, ${fill} 16%, transparent)`,
        }}
      />
    </div>
  );
}

export interface CollapsibleLogCardProps {
  id?: string;
  areaKey: AreaKey;
  title: string;
  summary: string;
  isLogged: boolean;
  expanded: boolean;
  onToggle: () => void;
  /** Optional 0..1 progress value displayed subtly along the bottom edge when collapsed. */
  miniProgress?: number;
  /** Increment to trigger a subtle weather-pattern burst on interaction. */
  burstKey?: number;
  children: ReactNode;
}

export function CollapsibleLogCard({
  id,
  areaKey,
  title,
  summary,
  isLogged,
  expanded,
  onToggle,
  miniProgress,
  burstKey = 0,
  children,
}: CollapsibleLogCardProps) {
  const [hovered, setHovered] = useState(false);
  const meta = AREA_META[areaKey];
  const Icon = meta.icon;
  const clampedProgress =
    miniProgress !== undefined && Number.isFinite(miniProgress)
      ? Math.min(100, Math.max(0, miniProgress * 100))
      : null;

  return (
    <section
      id={id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`db-card db-card-interactive animate-fade-in relative overflow-hidden scroll-mt-24 transition-all duration-300 ${
        expanded ? 'md:col-span-2' : ''
      }`}
      style={{
        borderColor: expanded
          ? meta.borderTint
          : isLogged && hovered
            ? meta.borderTint
            : undefined,
      }}
      aria-label={title}
    >
      <CategoryEffect
        area={areaKey}
        active={expanded || hovered}
        burstKey={burstKey}
        color={meta.tint}
      />

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="db-touch db-press relative z-10 flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200"
            style={{
              backgroundColor: isLogged || expanded ? meta.softTint : 'var(--db-bg-subtle)',
              color: isLogged || expanded ? meta.tint : 'var(--db-text-muted)',
              border: `1px solid ${isLogged || expanded ? meta.borderTint : 'var(--db-border)'}`,
              transform: hovered ? 'scale(1.05)' : 'scale(1)',
            }}
          >
            <Icon className="h-5 w-5" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
              {isLogged && (
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: meta.tint,
                    boxShadow: `0 0 8px ${meta.tint}`,
                  }}
                  aria-label="Logged"
                />
              )}
            </div>
            <p
              className="truncate text-[13px] tabular-nums"
              style={{ color: isLogged ? 'var(--db-text-secondary)' : 'var(--db-text-muted)' }}
            >
              {summary}
            </p>
          </div>
        </div>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-200"
          style={{
            color: expanded ? meta.tint : 'var(--db-text-muted)',
            backgroundColor: expanded ? meta.softTint : 'transparent',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
          aria-hidden="true"
        >
          <ChevronDown className="h-4.5 w-4.5" />
        </span>
      </button>

      {/* Subtle mini progress indicator on collapsed bento tile */}
      {!expanded && clampedProgress !== null && clampedProgress > 0 && (
        <div
          className="relative z-10 h-[3px] w-full overflow-hidden"
          style={{ backgroundColor: 'var(--db-border)' }}
          aria-hidden="true"
        >
          <div
            className="h-full transition-all duration-500 ease-out"
            style={{
              width: `${clampedProgress}%`,
              backgroundColor: meta.tint,
            }}
          />
        </div>
      )}

      {expanded && (
        <div
          className="animate-fade-in relative z-10 px-4 pb-4 pt-3.5"
          style={{ borderTop: '1px solid var(--db-border)' }}
        >
          {children}
        </div>
      )}
    </section>
  );
}
