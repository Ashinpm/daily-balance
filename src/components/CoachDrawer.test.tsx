import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CoachDrawer, type CoachDrawerProps } from './CoachDrawer';
import type { CoachMessage, PendingLogAction } from '../types';
import { getTodayKey } from '../utils/dates';

function makeProps(overrides: Partial<CoachDrawerProps> = {}): CoachDrawerProps {
  return {
    isOpen: true,
    onClose: vi.fn(),
    messages: [],
    isLoading: false,
    isOnline: true,
    hasApiKey: true,
    modelName: 'gemini-2.5-flash',
    onSendMessage: vi.fn(),
    onConfirmAction: vi.fn(),
    onDismissAction: vi.fn(),
    ...overrides,
  };
}

describe('CoachDrawer', () => {
  it('renders via portal directly under document.body and closes on Escape', () => {
    const props = makeProps();
    render(
      <div style={{ transform: 'translateY(0)' }}>
        <CoachDrawer {...props} />
      </div>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(screen.getByText('Gemini · gemini-2.5-flash')).toBeInTheDocument();
    expect(screen.getByText(/not medical or therapy advice/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('sends quick action chips with expected message kind', () => {
    const props = makeProps({ hasApiKey: false });
    render(<CoachDrawer {...props} />);

    expect(screen.getByText('No API key · Rule-based')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Morning plan' }));
    expect(props.onSendMessage).toHaveBeenCalledWith(expect.any(String), 'morning_plan');

    fireEvent.click(screen.getByRole('button', { name: 'Evening review' }));
    expect(props.onSendMessage).toHaveBeenCalledWith(expect.any(String), 'evening_review');

    fireEvent.click(screen.getByRole('button', { name: 'What next?' }));
    expect(props.onSendMessage).toHaveBeenCalledWith(expect.any(String), 'chat');
  });

  it('handles Confirm & Dismiss for pending log actions', async () => {
    const pendingAction: PendingLogAction = {
      id: 'act-1',
      type: 'money',
      targetDate: getTodayKey(),
      summary: 'Expense: ₹250 · Food (Lunch)',
      payload: { expense: [{ amount: 250, category: 'food', note: 'Lunch' }] },
      status: 'pending',
    };
    const messages: CoachMessage[] = [
      {
        id: 'm1',
        role: 'assistant',
        content: 'Got it — I prepared this entry for you.',
        createdAt: new Date().toISOString(),
        pendingAction,
      },
    ];
    const props = makeProps({ messages });
    render(<CoachDrawer {...props} />);

    expect(screen.getByText('Expense: ₹250 · Food (Lunch)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm & log/i }));
    await waitFor(() => {
      expect(props.onConfirmAction).toHaveBeenCalledWith('m1', pendingAction);
      expect(screen.getByRole('button', { name: 'Dismiss' })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(props.onDismissAction).toHaveBeenCalledWith('m1', 'act-1');
    });
  });

  it('safely renders HTML-like text without injecting script elements', () => {
    const payload = '<script>window.__xss = true</script> **Steady** step';
    const messages: CoachMessage[] = [
      {
        id: 'm-xss',
        role: 'assistant',
        content: payload,
        createdAt: new Date().toISOString(),
      },
    ];
    const { container } = render(<CoachDrawer {...makeProps({ messages })} />);

    expect(screen.getByText(/<script>window\.__xss = true<\/script>/)).toBeInTheDocument();
    expect(screen.getByText('Steady').tagName).toBe('STRONG');
    expect(document.querySelectorAll('script').length).toBe(0);
    expect(container.querySelector('script')).toBeNull();
  });
});
