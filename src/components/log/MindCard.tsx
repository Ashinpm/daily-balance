import { useState } from 'react';
import { Activity, Smile, Zap } from 'lucide-react';
import type { MindLog } from '../../types';
import { AREA_META, CollapsibleLogCard } from './shared';

export interface MindCardProps {
  mind: MindLog;
  onChange: (mind: MindLog) => void;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

interface ScaleOption {
  value: number;
  label: string;
}

const MOOD_OPTIONS: ScaleOption[] = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Down' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
];

const STRESS_OPTIONS: ScaleOption[] = [
  { value: 1, label: 'Calm' },
  { value: 2, label: 'Mild' },
  { value: 3, label: 'Some' },
  { value: 4, label: 'High' },
  { value: 5, label: 'Heavy' },
];

const ENERGY_OPTIONS: ScaleOption[] = [
  { value: 1, label: 'Drained' },
  { value: 2, label: 'Tired' },
  { value: 3, label: 'Steady' },
  { value: 4, label: 'Fresh' },
  { value: 5, label: 'Full' },
];

interface ScaleRowProps {
  label: string;
  icon: typeof Smile;
  options: ScaleOption[];
  value: number | null;
  onSelect: (next: number | null) => void;
  color: string;
  soft: string;
}

function ScaleRow({ label, icon: Icon, options, value, onSelect, color, soft }: ScaleRowProps) {
  const activeOption = options.find((o) => o.value === value);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className="h-4 w-4" style={{ color }} />
          <span className="text-[13px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
            {label}
          </span>
        </div>
        {activeOption && (
          <span className="text-[12px] font-medium" style={{ color }}>
            {activeOption.label} ({activeOption.value}/5)
          </span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={label}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect(active ? null : opt.value)}
              aria-pressed={active}
              aria-label={`${label} ${opt.value} ${opt.label}`}
              className="db-touch db-press flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-center transition-all duration-150 hover:scale-[1.02]"
              style={{
                backgroundColor: active ? soft : 'var(--db-bg-subtle)',
                border: `1px solid ${active ? color : 'var(--db-border)'}`,
                color: active ? color : 'var(--db-text-secondary)',
              }}
            >
              <span className="text-[15px] font-semibold leading-none tabular-nums">
                {opt.value}
              </span>
              <span className="text-[11px] leading-tight">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MindCard({ mind, onChange, expanded, onToggle, id }: MindCardProps) {
  const meta = AREA_META.mind;
  const [burstKey, setBurstKey] = useState(0);
  const isLogged =
    mind.mood !== null ||
    mind.stress !== null ||
    mind.energy !== null ||
    mind.note.trim().length > 0;

  const filledCount =
    (mind.mood !== null ? 1 : 0) +
    (mind.stress !== null ? 1 : 0) +
    (mind.energy !== null ? 1 : 0);

  const summaryParts: string[] = [];
  if (mind.mood !== null) summaryParts.push(`Mood ${mind.mood}`);
  if (mind.stress !== null) summaryParts.push(`Stress ${mind.stress}`);
  if (mind.energy !== null) summaryParts.push(`Energy ${mind.energy}`);
  const summary =
    summaryParts.length > 0
      ? summaryParts.join(' · ')
      : mind.note.trim()
        ? mind.note.trim()
        : 'Not logged yet';

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="mind"
      title="Mind"
      summary={summary}
      isLogged={isLogged}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={filledCount / 3}
      burstKey={burstKey}
    >
      <div className="space-y-4">
        <ScaleRow
          label="Mood"
          icon={Smile}
          options={MOOD_OPTIONS}
          value={mind.mood}
          color={meta.tint}
          soft={meta.softTint}
          onSelect={(mood) => {
            onChange({ ...mind, mood });
            setBurstKey((k) => k + 1);
          }}
        />

        <ScaleRow
          label="Stress"
          icon={Activity}
          options={STRESS_OPTIONS}
          value={mind.stress}
          color={meta.tint}
          soft={meta.softTint}
          onSelect={(stress) => {
            onChange({ ...mind, stress });
            setBurstKey((k) => k + 1);
          }}
        />

        <ScaleRow
          label="Energy"
          icon={Zap}
          options={ENERGY_OPTIONS}
          value={mind.energy}
          color={meta.tint}
          soft={meta.softTint}
          onSelect={(energy) => {
            onChange({ ...mind, energy });
            setBurstKey((k) => k + 1);
          }}
        />

        <label className="block space-y-1.5 pt-1">
          <span className="text-[12px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
            One-line note (optional)
          </span>
          <input
            type="text"
            value={mind.note}
            onChange={(e) => onChange({ ...mind, note: e.target.value })}
            placeholder="Anything on your mind today?"
            aria-label="Mind note"
            className="db-input text-[14px]"
          />
        </label>
      </div>
    </CollapsibleLogCard>
  );
}
