import { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { SCORE_METHODOLOGY } from '../utils/scoring';
import { AREA_META } from './log/shared';

export interface ScoreExplanationCardProps {
  defaultExpanded?: boolean;
}

const TIERS = [
  { label: 'Great', range: '80–100', color: 'var(--db-accent)', bg: 'var(--db-accent-soft)' },
  { label: 'Good', range: '65–79', color: '#10B981', bg: 'rgba(16, 185, 129, 0.14)' },
  { label: 'Okay', range: '45–64', color: 'var(--db-status-warn)', bg: 'var(--db-status-warn-soft)' },
  { label: 'Needs care', range: '0–44', color: 'var(--db-status-low)', bg: 'var(--db-status-low-soft)' },
];

export function ScoreExplanationCard({ defaultExpanded = true }: ScoreExplanationCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="db-card overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="db-touch db-press flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--db-accent-soft)', color: 'var(--db-accent)' }}
          >
            <Info className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-[14px] font-semibold">How your daily score works</p>
            <p className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
              Weights sum to 100 · normalized for partial days
            </p>
          </div>
        </div>
        <ChevronDown
          className="h-4.5 w-4.5 shrink-0 transition-transform duration-200"
          style={{
            color: 'var(--db-text-muted)',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        />
      </button>

      {expanded && (
        <div
          className="animate-fade-in space-y-4 px-4 pb-4 pt-3 text-[13px]"
          style={{ borderTop: '1px solid var(--db-border)' }}
        >
          {/* Weight breakdown */}
          <ul className="space-y-2.5">
            {SCORE_METHODOLOGY.map((item) => {
              const Icon = AREA_META[item.area].icon;
              return (
                <li key={item.area} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--db-accent)' }} />
                      <span className="font-medium">{item.label}</span>
                    </div>
                    <span className="text-[12px] font-semibold tabular-nums" style={{ color: 'var(--db-text-secondary)' }}>
                      {item.weight}%
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--db-border-strong)' }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.weight * 5}%`, backgroundColor: 'var(--db-accent)' }}
                    />
                  </div>
                  <p className="text-[12px] leading-relaxed" style={{ color: 'var(--db-text-muted)' }}>
                    {item.summary}
                  </p>
                </li>
              );
            })}
          </ul>

          {/* Partial day & compassionate design note */}
          <div
            className="space-y-1.5 rounded-xl p-3 text-[12px] leading-relaxed"
            style={{
              backgroundColor: 'var(--db-bg-subtle)',
              border: '1px solid var(--db-border)',
              color: 'var(--db-text-secondary)',
            }}
          >
            <p>
              <strong style={{ color: 'var(--db-text)' }}>Partial days are fair:</strong> If you
              only log 3 of 7 areas, your score is calculated from those 3 weights instead of
              treating missing entries as zero.
            </p>
            <p>
              <strong style={{ color: 'var(--db-text)' }}>Built for real life:</strong> Intentional
              rest days earn calm recovery credit (~82/100). Severe under-eating and burnout overwork
              gently lower the score instead of being rewarded.
            </p>
          </div>

          {/* Tier legend */}
          <div className="space-y-1.5">
            <p className="text-[12px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
              Score tiers
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIERS.map((tier) => (
                <div
                  key={tier.label}
                  className="flex flex-col items-center rounded-xl px-2.5 py-2 text-center"
                  style={{
                    backgroundColor: tier.bg,
                    border: `1px solid ${tier.bg}`,
                  }}
                >
                  <span className="text-[12px] font-semibold" style={{ color: tier.color }}>
                    {tier.label}
                  </span>
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--db-text-muted)' }}>
                    {tier.range}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
