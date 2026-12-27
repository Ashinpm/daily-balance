import { useEffect, useState } from 'react';
import type { AreaKey, DailyLog, UserGoals } from '../../types';
import type { FoodEstimateResult } from '../../utils/foodEstimator';
import { FoodCard } from './FoodCard';
import { GymCard } from './GymCard';
import { MindCard } from './MindCard';
import { MoneyCard } from './MoneyCard';
import { AREA_ORDER, countLoggedAreas } from './shared';
import { ScreenTimeCard } from './ScreenTimeCard';
import { SleepCard } from './SleepCard';
import { WorkCard } from './WorkCard';

export interface DailyLogEditorProps {
  log: DailyLog;
  goals: UserGoals;
  onChange: (next: DailyLog) => void;
  onEstimateFood?: (text: string) => Promise<FoodEstimateResult | null>;
  compact?: boolean;
  /** Optional signal to expand and scroll to a specific area card. */
  focusArea?: { area: AreaKey; seq: number } | null;
}

function makeExpandedMap(defaultExpanded: boolean): Record<AreaKey, boolean> {
  return {
    food: defaultExpanded,
    sleep: defaultExpanded,
    screen: defaultExpanded,
    gym: defaultExpanded,
    money: defaultExpanded,
    mind: defaultExpanded,
    work: defaultExpanded,
  };
}

export function DailyLogEditor({
  log,
  goals,
  onChange,
  onEstimateFood,
  compact = false,
  focusArea = null,
}: DailyLogEditorProps) {
  // Compact bento tiles start collapsed by default for a crisp, horizontal overview
  const [expandedMap, setExpandedMap] = useState<Record<AreaKey, boolean>>(() =>
    makeExpandedMap(false)
  );

  useEffect(() => {
    if (!focusArea) return;
    setExpandedMap((prev) => ({ ...prev, [focusArea.area]: true }));
    const el = document.getElementById(`log-area-${focusArea.area}`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusArea]);

  const loggedCount = countLoggedAreas(log);
  const allExpanded = AREA_ORDER.every((area) => expandedMap[area]);

  function toggleArea(area: AreaKey) {
    setExpandedMap((prev) => ({ ...prev, [area]: !prev[area] }));
  }

  function toggleAll() {
    setExpandedMap(makeExpandedMap(!allExpanded));
  }

  function updateLog(partial: Partial<DailyLog>) {
    onChange({
      ...log,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  }

  const gridClass = compact
    ? 'grid grid-cols-1 gap-3'
    : 'grid grid-cols-1 items-start gap-3.5 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <p className="text-[13px] font-medium tabular-nums" style={{ color: 'var(--db-text-secondary)' }}>
          {loggedCount} / {AREA_ORDER.length} logged
        </p>
        <button
          type="button"
          onClick={toggleAll}
          className="db-touch db-press -mr-2 inline-flex items-center rounded-xl px-3 text-[12px] font-medium transition-colors hover:text-[var(--db-accent)]"
          style={{ color: 'var(--db-text-muted)' }}
        >
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      <div className={gridClass}>
        <FoodCard
          id="log-area-food"
          items={log.food}
          goals={goals}
          onChange={(food) => updateLog({ food })}
          onEstimateWithAI={onEstimateFood}
          expanded={expandedMap.food}
          onToggle={() => toggleArea('food')}
        />

        <SleepCard
          id="log-area-sleep"
          sleep={log.sleep}
          goals={goals}
          onChange={(sleep) => updateLog({ sleep })}
          expanded={expandedMap.sleep}
          onToggle={() => toggleArea('sleep')}
        />

        <ScreenTimeCard
          id="log-area-screen"
          screenTime={log.screenTime}
          goals={goals}
          onChange={(screenTime) => updateLog({ screenTime })}
          expanded={expandedMap.screen}
          onToggle={() => toggleArea('screen')}
        />

        <GymCard
          id="log-area-gym"
          gym={log.gym}
          goals={goals}
          onChange={(gym) => updateLog({ gym })}
          expanded={expandedMap.gym}
          onToggle={() => toggleArea('gym')}
        />

        <MoneyCard
          id="log-area-money"
          expenses={log.expenses}
          goals={goals}
          onChange={(expenses) => updateLog({ expenses })}
          expanded={expandedMap.money}
          onToggle={() => toggleArea('money')}
        />

        <MindCard
          id="log-area-mind"
          mind={log.mind}
          onChange={(mind) => updateLog({ mind })}
          expanded={expandedMap.mind}
          onToggle={() => toggleArea('mind')}
        />

        <WorkCard
          id="log-area-work"
          work={log.work}
          goals={goals}
          onChange={(work) => updateLog({ work })}
          expanded={expandedMap.work}
          onToggle={() => toggleArea('work')}
        />
      </div>
    </div>
  );
}
