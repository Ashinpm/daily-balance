import { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { FoodItem, FoodSource, UserGoals } from '../../types';
import { estimateFoodOffline, type FoodEstimateResult } from '../../utils/foodEstimator';
import { NumberStepper } from '../NumberStepper';
import { AREA_META, CollapsibleLogCard, ProgressBar, createItemId } from './shared';

export interface FoodCardProps {
  items: FoodItem[];
  goals: UserGoals;
  onChange: (items: FoodItem[]) => void;
  onEstimateWithAI?: (text: string) => Promise<FoodEstimateResult | null>;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

const SOURCE_LABELS: Record<FoodSource, string> = {
  estimated: 'estimated',
  ai: 'ai',
  manual: 'manual',
};

function SourceBadge({ source }: { source: FoodSource }) {
  const isAccent = source === 'ai';
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize"
      style={{
        backgroundColor: isAccent ? 'var(--db-accent-soft)' : 'var(--db-bg-subtle)',
        color: isAccent ? 'var(--db-accent)' : 'var(--db-text-muted)',
        border: `1px solid ${isAccent ? 'var(--db-accent-border)' : 'var(--db-border)'}`,
      }}
    >
      {SOURCE_LABELS[source]}
    </span>
  );
}

export function FoodCard({
  items,
  goals,
  onChange,
  onEstimateWithAI,
  expanded,
  onToggle,
  id,
}: FoodCardProps) {
  const meta = AREA_META.food;
  const [description, setDescription] = useState('');
  const [caloriesInput, setCaloriesInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [draftSource, setDraftSource] = useState<FoodSource>('manual');
  const [estimateNote, setEstimateNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editCal, setEditCal] = useState('');
  const [editProt, setEditProt] = useState('');

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, item) => ({
          calories: acc.calories + (Number.isFinite(item.calories) ? item.calories : 0),
          protein: acc.protein + (Number.isFinite(item.protein) ? item.protein : 0),
        }),
        { calories: 0, protein: 0 }
      ),
    [items]
  );

  const summary =
    items.length === 0
      ? 'Not logged yet'
      : `${Math.round(totals.calories).toLocaleString('en-IN')} kcal · ${Math.round(totals.protein)}g protein`;

  const calOver = goals.calorieTarget > 0 && totals.calories > goals.calorieTarget * 1.1;
  const miniProgress = goals.calorieTarget > 0 ? totals.calories / goals.calorieTarget : 0;

  function applyEstimate(result: FoodEstimateResult) {
    setCaloriesInput(String(Math.round(result.calories)));
    setProteinInput(String(Math.round(result.protein)));
    setDraftSource(result.source);
    setEstimateNote(result.note);
    setBurstKey((k) => k + 1);
  }

  function handleOfflineEstimate() {
    const trimmed = description.trim();
    if (!trimmed) {
      setEstimateNote('Type what you ate first, e.g. "2 dosas, sambar, 1 tea".');
      return;
    }
    const result = estimateFoodOffline(trimmed);
    applyEstimate(result);
  }

  async function handleAIEstimate() {
    if (!onEstimateWithAI) return;
    const trimmed = description.trim();
    if (!trimmed) {
      setEstimateNote('Type what you ate first.');
      return;
    }
    setAiLoading(true);
    setEstimateNote(null);
    try {
      const result = await onEstimateWithAI(trimmed);
      if (result) {
        applyEstimate(result);
      } else {
        const fallback = estimateFoodOffline(trimmed);
        applyEstimate(fallback);
        setEstimateNote(`AI unavailable — used offline estimate. ${fallback.note}`);
      }
    } catch {
      const fallback = estimateFoodOffline(trimmed);
      applyEstimate(fallback);
      setEstimateNote('AI request failed — used offline estimate. You can edit anytime.');
    } finally {
      setAiLoading(false);
    }
  }

  function handleAddMeal() {
    const trimmed = description.trim();
    if (!trimmed) return;

    let cal = caloriesInput.trim() === '' ? NaN : Number(caloriesInput);
    let prot = proteinInput.trim() === '' ? NaN : Number(proteinInput);
    let source: FoodSource = draftSource;

    if (!Number.isFinite(cal) || !Number.isFinite(prot)) {
      const fallback = estimateFoodOffline(trimmed);
      if (!Number.isFinite(cal)) cal = fallback.calories;
      if (!Number.isFinite(prot)) prot = fallback.protein;
      if (caloriesInput.trim() === '' && proteinInput.trim() === '') {
        source = 'estimated';
      }
    }

    const nextItem: FoodItem = {
      id: createItemId('food'),
      description: trimmed,
      calories: Math.max(0, Math.round(cal)),
      protein: Math.max(0, Math.round(prot)),
      source,
      createdAt: new Date().toISOString(),
    };

    onChange([...items, nextItem]);
    setDescription('');
    setCaloriesInput('');
    setProteinInput('');
    setDraftSource('manual');
    setEstimateNote(null);
    setBurstKey((k) => k + 1);
  }

  function handleDelete(itemId: string) {
    if (editingId === itemId) setEditingId(null);
    onChange(items.filter((i) => i.id !== itemId));
  }

  function startEdit(item: FoodItem) {
    setEditingId(item.id);
    setEditDesc(item.description);
    setEditCal(String(Math.round(item.calories)));
    setEditProt(String(Math.round(item.protein)));
  }

  function saveEdit(item: FoodItem) {
    const nextDesc = editDesc.trim() || item.description;
    const nextCal = Math.max(0, Math.round(Number(editCal) || 0));
    const nextProt = Math.max(0, Math.round(Number(editProt) || 0));
    const numbersChanged =
      nextCal !== Math.round(item.calories) || nextProt !== Math.round(item.protein);

    onChange(
      items.map((entry) =>
        entry.id === item.id
          ? {
              ...entry,
              description: nextDesc,
              calories: nextCal,
              protein: nextProt,
              source: numbersChanged ? 'manual' : entry.source,
            }
          : entry
      )
    );
    setEditingId(null);
    setBurstKey((k) => k + 1);
  }

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="food"
      title="Food"
      summary={summary}
      isLogged={items.length > 0}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={miniProgress}
      burstKey={burstKey}
    >
      <div className="space-y-4">
        {/* Progress summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-[13px]">
              <span style={{ color: 'var(--db-text-secondary)' }}>Calories</span>
              <span className="font-semibold tabular-nums">
                {Math.round(totals.calories).toLocaleString('en-IN')}{' '}
                <span className="font-normal" style={{ color: 'var(--db-text-muted)' }}>
                  / {goals.calorieTarget.toLocaleString('en-IN')} kcal
                </span>
              </span>
            </div>
            <ProgressBar
              value={totals.calories}
              max={goals.calorieTarget}
              tone={calOver ? 'warn' : 'accent'}
              color={meta.tint}
              label="Calories progress"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-[13px]">
              <span style={{ color: 'var(--db-text-secondary)' }}>Protein</span>
              <span className="font-semibold tabular-nums">
                {Math.round(totals.protein)}g{' '}
                <span className="font-normal" style={{ color: 'var(--db-text-muted)' }}>
                  / {goals.proteinTarget}g
                </span>
              </span>
            </div>
            <ProgressBar
              value={totals.protein}
              max={goals.proteinTarget}
              color={meta.tint}
              label="Protein progress"
            />
          </div>
        </div>

        {/* Add meal form */}
        <div
          className="space-y-3 rounded-xl p-3.5"
          style={{
            backgroundColor: 'var(--db-bg-subtle)',
            border: '1px solid var(--db-border)',
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium" style={{ color: 'var(--db-text-secondary)' }}>
              Describe your meal in plain words
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (!e.target.value.trim()) setEstimateNote(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddMeal();
                }
              }}
              placeholder="2 dosas, sambar, 1 tea"
              className="db-input text-[14px]"
              aria-label="Meal description"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleOfflineEstimate}
              className="db-touch db-press db-btn-pill inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium"
              style={{
                backgroundColor: meta.softTint,
                color: meta.tint,
                border: `1px solid ${meta.borderTint}`,
              }}
            >
              Estimate
            </button>

            {onEstimateWithAI && (
              <button
                type="button"
                onClick={handleAIEstimate}
                disabled={aiLoading}
                className="db-touch db-press db-btn-pill inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--db-surface)',
                  color: 'var(--db-text)',
                  border: '1px solid var(--db-border-strong)',
                }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--db-accent)' }} />
                {aiLoading ? 'Estimating…' : 'AI estimate'}
              </button>
            )}
          </div>

          {estimateNote && (
            <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--db-text-secondary)' }}>
              <SourceBadge source={draftSource} />
              <span>{estimateNote}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <span className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
                Calories (kcal)
              </span>
              <NumberStepper
                value={caloriesInput === '' ? 0 : Number(caloriesInput)}
                onChange={(v) => setCaloriesInput(v === 0 ? '' : String(v))}
                min={0}
                max={5000}
                step={25}
                unit="kcal"
                ariaLabel="Meal calories"
                size="sm"
              />
            </div>
            <div className="space-y-1">
              <span className="text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
                Protein (g)
              </span>
              <NumberStepper
                value={proteinInput === '' ? 0 : Number(proteinInput)}
                onChange={(v) => setProteinInput(v === 0 ? '' : String(v))}
                min={0}
                max={300}
                step={5}
                unit="g"
                ariaLabel="Meal protein"
                size="sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddMeal}
            disabled={!description.trim()}
            className="db-touch db-press db-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            Add meal
          </button>
        </div>

        {/* Logged items */}
        {items.length > 0 && (
          <ul className="space-y-2" aria-label="Logged meals">
            {items.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <li
                  key={item.id}
                  className="animate-fade-in rounded-xl p-3"
                  style={{
                    backgroundColor: 'var(--db-bg-subtle)',
                    border: '1px solid var(--db-border)',
                  }}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="db-input text-[14px]"
                        aria-label="Edit meal description"
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="space-y-1">
                          <span className="text-[11px]" style={{ color: 'var(--db-text-muted)' }}>
                            Calories
                          </span>
                          <NumberStepper
                            value={Number(editCal) || 0}
                            onChange={(v) => setEditCal(String(v))}
                            min={0}
                            max={5000}
                            step={10}
                            unit="kcal"
                            ariaLabel="Edit meal calories"
                            size="sm"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px]" style={{ color: 'var(--db-text-muted)' }}>
                            Protein (g)
                          </span>
                          <NumberStepper
                            value={Number(editProt) || 0}
                            onChange={(v) => setEditProt(String(v))}
                            min={0}
                            max={300}
                            step={1}
                            unit="g"
                            ariaLabel="Edit meal protein"
                            size="sm"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="db-touch db-press inline-flex items-center gap-1 rounded-xl px-3 text-[13px] font-medium"
                          style={{
                            color: 'var(--db-text-secondary)',
                            border: '1px solid var(--db-border-strong)',
                          }}
                        >
                          <X className="h-4 w-4" />
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(item)}
                          className="db-touch db-press db-btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 text-[13px] font-semibold"
                        >
                          <Check className="h-4 w-4" />
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{item.description}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]" style={{ color: 'var(--db-text-secondary)' }}>
                          <span className="tabular-nums font-medium">{Math.round(item.calories)} kcal</span>
                          <span style={{ color: 'var(--db-text-muted)' }}>·</span>
                          <span className="tabular-nums">{Math.round(item.protein)}g protein</span>
                          <SourceBadge source={item.source} />
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={`Edit ${item.description}`}
                          className="db-touch db-press flex items-center justify-center rounded-xl transition-colors hover:bg-[var(--db-surface-hover)]"
                          style={{ color: 'var(--db-text-muted)' }}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          aria-label={`Delete ${item.description}`}
                          className="db-touch db-press flex items-center justify-center rounded-xl transition-colors hover:bg-[var(--db-surface-hover)]"
                          style={{ color: 'var(--db-text-muted)' }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </CollapsibleLogCard>
  );
}
