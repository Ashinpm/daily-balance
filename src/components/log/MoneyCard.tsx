import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ExpenseItem,
  type UserGoals,
} from '../../types';
import { AREA_META, CollapsibleLogCard, ProgressBar, createItemId } from './shared';

export interface MoneyCardProps {
  expenses: ExpenseItem[];
  goals: UserGoals;
  onChange: (expenses: ExpenseItem[]) => void;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  food: 'Food',
  travel: 'Travel',
  bills: 'Bills',
  shopping: 'Shopping',
  other: 'Other',
};

const QUICK_ADD_AMOUNTS = [50, 100, 250, 500];

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function MoneyCard({
  expenses,
  goals,
  onChange,
  expanded,
  onToggle,
  id,
}: MoneyCardProps) {
  const meta = AREA_META.money;
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [note, setNote] = useState('');
  const [burstKey, setBurstKey] = useState(0);

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0),
    [expenses]
  );

  const overBudget = goals.dailyBudget > 0 && totalSpent > goals.dailyBudget;
  const significantlyOver = goals.dailyBudget > 0 && totalSpent > goals.dailyBudget * 1.25;
  const miniProgress = goals.dailyBudget > 0 ? totalSpent / goals.dailyBudget : 0;

  const summary =
    expenses.length === 0
      ? 'Not logged yet'
      : `${formatINR(totalSpent)} · ${expenses.length} ${expenses.length === 1 ? 'item' : 'items'}`;

  const parsedAmount = Number(amountInput);
  const canAdd = amountInput.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount > 0;

  function bumpAmount(delta: number) {
    const current = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
    setAmountInput(String(Math.round(current + delta)));
  }

  function handleAdd() {
    if (!canAdd) return;
    const item: ExpenseItem = {
      id: createItemId('exp'),
      amount: Math.round(parsedAmount * 100) / 100,
      category,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    };
    onChange([...expenses, item]);
    setAmountInput('');
    setNote('');
    setBurstKey((k) => k + 1);
  }

  function handleDelete(itemId: string) {
    onChange(expenses.filter((e) => e.id !== itemId));
  }

  return (
    <CollapsibleLogCard
      id={id}
      areaKey="money"
      title="Spending"
      summary={summary}
      isLogged={expenses.length > 0}
      expanded={expanded}
      onToggle={onToggle}
      miniProgress={miniProgress}
      burstKey={burstKey}
    >
      <div className="space-y-4">
        {/* Daily total vs budget */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-[13px]">
            <span style={{ color: 'var(--db-text-secondary)' }}>Today&apos;s spend</span>
            <span
              className="font-semibold tabular-nums"
              style={{
                color: significantlyOver
                  ? 'var(--db-status-low)'
                  : overBudget
                    ? 'var(--db-status-warn)'
                    : 'var(--db-text)',
              }}
            >
              {formatINR(totalSpent)}{' '}
              <span className="font-normal" style={{ color: 'var(--db-text-muted)' }}>
                / {formatINR(goals.dailyBudget)}
              </span>
            </span>
          </div>
          <ProgressBar
            value={totalSpent}
            max={goals.dailyBudget}
            tone={significantlyOver ? 'low' : overBudget ? 'warn' : 'accent'}
            color={meta.tint}
            label="Daily spending vs budget"
          />
          {overBudget && (
            <p
              className="pt-0.5 text-[12px]"
              style={{ color: significantlyOver ? 'var(--db-status-low)' : 'var(--db-status-warn)' }}
            >
              {formatINR(totalSpent - goals.dailyBudget)} above your daily budget — just something to notice.
            </p>
          )}
        </div>

        {/* Quick add form */}
        <div
          className="space-y-3 rounded-xl p-3.5"
          style={{
            backgroundColor: 'var(--db-bg-subtle)',
            border: '1px solid var(--db-border)',
          }}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[170px_1fr]">
            {/* Flex container so ₹ NEVER overlaps typed digits */}
            <div className="db-input flex items-center gap-2 focus-within:border-[var(--db-accent)]">
              <span
                data-testid="currency-prefix"
                className="shrink-0 select-none text-[15px] font-semibold"
                style={{ color: meta.tint }}
              >
                ₹
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="1"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="Amount"
                aria-label="Expense amount"
                className="min-w-0 flex-1 bg-transparent text-[15px] font-medium tabular-nums outline-none placeholder:text-[var(--db-text-muted)]"
              />
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder="Short note (optional)"
              aria-label="Expense note"
              className="db-input text-[14px]"
            />
          </div>

          {/* Quick increment chips */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick amount chips">
            {QUICK_ADD_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => bumpAmount(amt)}
                className="db-touch db-press db-btn-pill rounded-xl px-3 text-[12px] font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--db-surface)',
                  border: '1px solid var(--db-border)',
                  color: 'var(--db-text-secondary)',
                }}
              >
                +₹{amt}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Expense category">
            {EXPENSE_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={active}
                  className="db-touch db-press db-btn-pill rounded-xl px-3 text-[13px] font-medium"
                  style={{
                    backgroundColor: active ? meta.softTint : 'var(--db-surface)',
                    border: `1px solid ${active ? meta.tint : 'var(--db-border)'}`,
                    color: active ? meta.tint : 'var(--db-text-secondary)',
                  }}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={!canAdd}
            className="db-touch db-press db-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            Add expense
          </button>
        </div>

        {/* Expense list */}
        {expenses.length > 0 && (
          <ul className="space-y-2" aria-label="Logged expenses">
            {expenses.map((item) => (
              <li
                key={item.id}
                className="animate-fade-in flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                style={{
                  backgroundColor: 'var(--db-bg-subtle)',
                  border: '1px solid var(--db-border)',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold tabular-nums">
                      {formatINR(item.amount)}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: meta.softTint,
                        color: meta.tint,
                        border: `1px solid ${meta.borderTint}`,
                      }}
                    >
                      {CATEGORY_LABELS[item.category]}
                    </span>
                  </div>
                  {item.note && (
                    <p className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--db-text-muted)' }}>
                      {item.note}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Delete ${formatINR(item.amount)} ${CATEGORY_LABELS[item.category]} expense`}
                  className="db-touch db-press flex shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--db-surface-hover)]"
                  style={{ color: 'var(--db-text-muted)' }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </CollapsibleLogCard>
  );
}
