import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS, createEmptyDailyLog, type DailyLog } from '../../types';
import { DailyLogEditor } from './DailyLogEditor';

function Harness({ initial }: { initial?: DailyLog }) {
  const [log, setLog] = useState<DailyLog>(() => initial ?? createEmptyDailyLog('2026-12-26'));
  return <DailyLogEditor log={log} goals={DEFAULT_GOALS} onChange={setLog} />;
}

function expandCard(label: string) {
  const section = screen.getByRole('region', { name: label });
  const toggle = within(section).getByRole('button', { expanded: false });
  fireEvent.click(toggle);
  return section;
}

describe('DailyLogEditor', () => {
  it('starts collapsed as compact bento tiles and expands on click', () => {
    render(<Harness />);
    expect(screen.queryByLabelText('Meal description')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Expense amount')).not.toBeInTheDocument();

    expandCard('Food');
    expect(screen.getByLabelText('Meal description')).toBeInTheDocument();
  });

  it('estimates food offline, allows editing before & after adding, and deletes items', () => {
    render(<Harness />);
    expandCard('Food');

    const descInput = screen.getByLabelText('Meal description');
    fireEvent.change(descInput, { target: { value: '2 dosas, sambar, 1 tea' } });
    fireEvent.click(screen.getByRole('button', { name: 'Estimate' }));

    const calInput = screen.getByLabelText('Meal calories') as HTMLInputElement;
    const protInput = screen.getByLabelText('Meal protein') as HTMLInputElement;
    expect(Number(calInput.value)).toBeGreaterThan(400);
    expect(Number(protInput.value)).toBeGreaterThan(0);

    // Edit calories before adding
    fireEvent.change(calInput, { target: { value: '520' } });
    fireEvent.click(screen.getByRole('button', { name: /Add meal/i }));

    const mealList = screen.getByRole('list', { name: 'Logged meals' });
    expect(within(mealList).getByText('2 dosas, sambar, 1 tea')).toBeInTheDocument();
    expect(within(mealList).getByText('520 kcal')).toBeInTheDocument();
    expect(within(mealList).getByText('estimated')).toBeInTheDocument();
    expect(screen.getByText('1 / 7 logged')).toBeInTheDocument();

    // Inline edit existing item
    fireEvent.click(screen.getByRole('button', { name: 'Edit 2 dosas, sambar, 1 tea' }));
    const editCalInput = screen.getByLabelText('Edit meal calories');
    fireEvent.change(editCalInput, { target: { value: '480' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(within(mealList).getByText('480 kcal')).toBeInTheDocument();
    expect(within(mealList).getByText('manual')).toBeInTheDocument();

    // Delete item
    fireEvent.click(screen.getByRole('button', { name: 'Delete 2 dosas, sambar, 1 tea' }));
    expect(screen.queryByRole('list', { name: 'Logged meals' })).not.toBeInTheDocument();
    expect(screen.getByText('0 / 7 logged')).toBeInTheDocument();
  });

  it('toggles gym rest day calmly and updates logged state', () => {
    render(<Harness />);
    expandCard('Gym & movement');

    const restToggle = screen.getByRole('button', { name: /Rest day/i });
    expect(restToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('group', { name: 'Workout duration presets' })).toBeInTheDocument();

    fireEvent.click(restToggle);
    expect(restToggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Recovery is part of consistency/i)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Workout duration presets' })).not.toBeInTheDocument();
    expect(screen.getByText('1 / 7 logged')).toBeInTheDocument();

    fireEvent.click(restToggle);
    expect(restToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('group', { name: 'Workout duration presets' })).toBeInTheDocument();
  });

  it('keeps ₹ currency prefix in its own flex sibling (no overlap) and adds/deletes expenses', () => {
    render(<Harness />);
    expandCard('Spending');

    const prefix = screen.getByTestId('currency-prefix');
    const amountInput = screen.getByLabelText('Expense amount');
    expect(prefix.parentElement).toBe(amountInput.parentElement);
    expect(prefix.className).not.toContain('absolute');
    expect(prefix.parentElement?.className).toContain('flex');

    fireEvent.change(amountInput, { target: { value: '450' } });
    fireEvent.change(screen.getByLabelText('Expense note'), { target: { value: 'Auto to office' } });
    fireEvent.click(within(screen.getByRole('group', { name: 'Expense category' })).getByRole('button', { name: 'Travel' }));
    fireEvent.click(screen.getByRole('button', { name: /Add expense/i }));

    const list = screen.getByRole('list', { name: 'Logged expenses' });
    expect(within(list).getByText('₹450')).toBeInTheDocument();
    expect(within(list).getByText('Travel')).toBeInTheDocument();
    expect(within(list).getByText('Auto to office')).toBeInTheDocument();

    // Push past default ₹600 budget using quick chip
    fireEvent.click(screen.getByRole('button', { name: '+₹250' }));
    fireEvent.click(screen.getByRole('button', { name: /Add expense/i }));
    expect(screen.getByText(/₹100 above your daily budget/i)).toBeInTheDocument();

    // Delete first expense
    fireEvent.click(screen.getByRole('button', { name: 'Delete ₹450 Travel expense' }));
    expect(screen.queryByText('Auto to office')).not.toBeInTheDocument();
    expect(screen.queryByText(/above your daily budget/i)).not.toBeInTheDocument();
  });

  it('computes sleep duration across midnight accurately', () => {
    render(<Harness />);
    expandCard('Sleep');

    fireEvent.change(screen.getByLabelText('Bedtime'), { target: { value: '23:30' } });
    fireEvent.change(screen.getByLabelText('Wake time'), { target: { value: '07:00' } });

    expect(screen.getByTestId('sleep-duration')).toHaveTextContent('7h 30m');
    expect(screen.getByText('1 / 7 logged')).toBeInTheDocument();
  });

  it('updates mood, stress, energy taps and note in Mind card', () => {
    render(<Harness />);
    expandCard('Mind');

    const mood4 = screen.getByRole('button', { name: 'Mood 4 Good' });
    const stress2 = screen.getByRole('button', { name: 'Stress 2 Mild' });
    const energy5 = screen.getByRole('button', { name: 'Energy 5 Full' });

    fireEvent.click(mood4);
    fireEvent.click(stress2);
    fireEvent.click(energy5);
    fireEvent.change(screen.getByLabelText('Mind note'), {
      target: { value: 'Calm morning walk helped' },
    });

    expect(mood4).toHaveAttribute('aria-pressed', 'true');
    expect(stress2).toHaveAttribute('aria-pressed', 'true');
    expect(energy5).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Mood 4 · Stress 2 · Energy 5')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Calm morning walk helped')).toBeInTheDocument();
    expect(screen.getByText('1 / 7 logged')).toBeInTheDocument();
  });
});
