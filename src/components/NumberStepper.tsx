import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

export interface NumberStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  prefix?: string;
  label?: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
  allowDecimal?: boolean;
}

function clampValue(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function roundToStep(val: number, step: number): number {
  const decimals = (String(step).split('.')[1] ?? '').length;
  const factor = Math.pow(10, Math.max(0, decimals));
  return Math.round(val * factor) / factor;
}

export function NumberStepper({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  unit,
  prefix,
  label,
  ariaLabel,
  size = 'md',
  className = '',
  allowDecimal,
}: NumberStepperProps): React.JSX.Element {
  const decimal = allowDecimal ?? !Number.isInteger(step);
  const [draft, setDraft] = useState<string>(() => String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const effectiveAria = ariaLabel ?? label ?? 'Number value';
  const atMin = value <= min;
  const atMax = value >= max;

  const commit = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      setDraft(String(value));
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = clampValue(decimal ? roundToStep(parsed, step) : Math.round(parsed), min, max);
    setDraft(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const handleDecrement = () => {
    const next = clampValue(roundToStep(value - step, step), min, max);
    setDraft(String(next));
    onChange(next);
  };

  const handleIncrement = () => {
    const next = clampValue(roundToStep(value + step, step), min, max);
    setDraft(String(next));
    onChange(next);
  };

  const btnSizeClass = size === 'sm' ? 'h-9 w-9 min-h-[44px] min-w-[44px]' : 'h-11 w-11 min-h-[44px] min-w-[44px]';

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <span className="text-xs font-medium text-[var(--db-text-secondary)]">{label}</span>
      )}
      <div
        className="inline-flex w-full items-center justify-between gap-1.5 rounded-full border p-1 transition-all duration-150"
        style={{
          backgroundColor: 'var(--db-bg-subtle)',
          borderColor: focused ? 'var(--db-accent)' : 'var(--db-border-strong)',
          boxShadow: focused ? '0 0 0 3px rgba(var(--db-accent-rgb), 0.16)' : undefined,
        }}
      >
        <button
          type="button"
          onClick={handleDecrement}
          disabled={atMin}
          aria-label={`Decrease ${effectiveAria}`}
          className={`db-press inline-flex shrink-0 items-center justify-center rounded-full border transition-all disabled:cursor-not-allowed disabled:opacity-35 ${btnSizeClass}`}
          style={{
            backgroundColor: 'var(--db-surface)',
            borderColor: 'var(--db-border)',
            color: 'var(--db-text)',
          }}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-1 px-1">
          {prefix && (
            <span className="shrink-0 select-none text-sm font-semibold text-[var(--db-text-muted)]">
              {prefix}
            </span>
          )}
          <input
            type="text"
            inputMode={decimal ? 'decimal' : 'numeric'}
            aria-label={effectiveAria}
            value={draft}
            onFocus={(e) => {
              setFocused(true);
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const nextRaw = e.target.value;
              setDraft(nextRaw);
              const parsed = Number(nextRaw);
              if (nextRaw.trim() !== '' && Number.isFinite(parsed)) {
                const clamped = clampValue(parsed, min, max);
                if (clamped === parsed) {
                  onChange(clamped);
                }
              }
            }}
            onBlur={(e) => {
              setFocused(false);
              commit(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                handleIncrement();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                handleDecrement();
              }
            }}
            className="w-full min-w-[2.5ch] max-w-[7ch] bg-transparent text-center font-semibold tabular-nums outline-none"
            style={{
              fontSize: size === 'sm' ? '0.9375rem' : '1rem',
              color: 'var(--db-text)',
            }}
          />
          {unit && (
            <span className="shrink-0 select-none text-xs font-medium text-[var(--db-text-muted)]">
              {unit}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleIncrement}
          disabled={atMax}
          aria-label={`Increase ${effectiveAria}`}
          className={`db-press inline-flex shrink-0 items-center justify-center rounded-full border transition-all disabled:cursor-not-allowed disabled:opacity-35 ${btnSizeClass}`}
          style={{
            backgroundColor: 'var(--db-accent-soft)',
            borderColor: 'var(--db-accent-border)',
            color: 'var(--db-accent-text)',
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
