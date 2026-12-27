import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Send,
  Sparkles,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CoachMessage,
  CoachMessageKind,
  PendingLogAction,
} from '../types';
import { formatDisplayDate } from '../utils/dates';

export interface CoachDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: CoachMessage[];
  isLoading: boolean;
  isOnline: boolean;
  hasApiKey: boolean;
  modelName: string;
  onSendMessage: (text: string, kind?: CoachMessageKind) => Promise<void> | void;
  onConfirmAction: (messageId: string, action: PendingLogAction) => Promise<void> | void;
  onDismissAction: (messageId: string, actionId: string) => Promise<void> | void;
  onClearHistory?: () => Promise<void> | void;
}

const QUICK_ACTIONS: Array<{ label: string; prompt: string; kind: CoachMessageKind }> = [
  {
    label: 'Morning plan',
    prompt: 'Help me plan a calm, realistic morning based on my recent days.',
    kind: 'morning_plan',
  },
  {
    label: 'Evening review',
    prompt: 'Give me an honest, gentle review of my day so far.',
    kind: 'evening_review',
  },
  {
    label: 'What next?',
    prompt: 'What is one small, helpful step I can take next today?',
    kind: 'chat',
  },
];

/**
 * Safely renders plain text with paragraph breaks, bullet lines, and **bold** spans.
 * Never parses raw HTML or uses dangerouslySetInnerHTML.
 */
function renderInlineBold(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--db-text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function SafeMessageText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (endIdx: number) => {
    if (bullets.length === 0) return;
    const current = bullets;
    bullets = [];
    blocks.push(
      <ul key={`ul-${endIdx}`} className="list-disc space-y-1 pl-5">
        {current.map((item, i) => (
          <li key={`li-${endIdx}-${i}`} className="leading-relaxed">
            {renderInlineBold(item, `li-${endIdx}-${i}`)}
          </li>
        ))}
      </ul>
    );
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (/^[-•*]\s+/.test(trimmed)) {
      bullets.push(trimmed.replace(/^[-•*]\s+/, ''));
      return;
    }
    flushBullets(idx);
    if (trimmed.length === 0) return;
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineBold(trimmed, `p-${idx}`)}
      </p>
    );
  });
  flushBullets(lines.length);

  if (blocks.length === 0) {
    return <p className="leading-relaxed">{content}</p>;
  }
  return <div className="space-y-2">{blocks}</div>;
}

export function CoachDrawer({
  isOpen,
  onClose,
  messages,
  isLoading,
  isOnline,
  hasApiKey,
  modelName,
  onSendMessage,
  onConfirmAction,
  onDismissAction,
  onClearHistory,
}: CoachDrawerProps) {
  const titleId = useId();
  const [draft, setDraft] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const endEl = scrollEndRef.current;
    if (endEl && typeof endEl.scrollIntoView === 'function') {
      endEl.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [isOpen, messages.length, isLoading]);

  if (!isOpen) return null;

  const usingGemini = hasApiKey && isOnline;
  const modeLabel = usingGemini
    ? `Gemini · ${modelName}`
    : !isOnline
      ? 'Offline guide'
      : 'No API key · Rule-based';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isLoading) return;
    setDraft('');
    await onSendMessage(trimmed, 'chat');
  };

  const handleQuickAction = async (prompt: string, kind: CoachMessageKind) => {
    if (isLoading) return;
    await onSendMessage(prompt, kind);
  };

  const handleConfirm = async (msgId: string, action: PendingLogAction) => {
    setActionBusyId(action.id);
    try {
      await onConfirmAction(msgId, action);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDismiss = async (msgId: string, actionId: string) => {
    setActionBusyId(actionId);
    try {
      await onDismissAction(msgId, actionId);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleClear = async () => {
    if (!onClearHistory) return;
    await onClearHistory();
    setConfirmClear(false);
  };

  const drawer = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end md:p-4 animate-overlay-in"
      style={{ backgroundColor: 'var(--db-overlay)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-[88dvh] max-h-[760px] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border md:h-full md:max-h-none md:w-[420px] md:max-w-[420px] md:rounded-3xl animate-slide-up"
        style={{
          backgroundColor: 'var(--db-bg)',
          borderColor: 'var(--db-border-strong)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.42), 0 0 0 1px var(--db-accent-border)',
          backdropFilter: 'blur(20px)',
        }}
      >
        {/* Header */}
        <header
          className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3"
          style={{
            backgroundColor: 'var(--db-surface)',
            borderColor: 'var(--db-border)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--db-accent-soft)',
                  color: 'var(--db-accent)',
                }}
                aria-hidden="true"
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <h2
                id={titleId}
                className="truncate text-base font-semibold tracking-tight text-[var(--db-text)]"
              >
                Daily Balance Coach
              </h2>
            </div>

            <div className="mt-1 flex items-center gap-1.5 pl-10">
              {!isOnline && (
                <WifiOff
                  className="h-3 w-3 shrink-0"
                  style={{ color: 'var(--db-status-warn)' }}
                  aria-hidden="true"
                />
              )}
              <span
                className="truncate rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: usingGemini
                    ? 'var(--db-accent-soft)'
                    : 'var(--db-bg-subtle)',
                  color: usingGemini
                    ? 'var(--db-accent)'
                    : 'var(--db-text-secondary)',
                }}
              >
                {modeLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onClearHistory && messages.length > 0 && !confirmClear && (
              <button
                type="button"
                aria-label="Clear coach history"
                onClick={() => setConfirmClear(true)}
                className="db-touch db-press inline-flex items-center justify-center rounded-xl text-[var(--db-text-muted)] hover:text-[var(--db-text)] cursor-pointer"
              >
                <Trash2 className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close coach"
              className="db-touch db-press inline-flex items-center justify-center rounded-xl border border-[var(--db-border)] bg-[var(--db-bg-subtle)] text-[var(--db-text-secondary)] hover:text-[var(--db-text)] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Inline clear confirmation */}
        {confirmClear && (
          <div
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--db-status-low-soft)',
              borderColor: 'rgba(225, 29, 72, 0.25)',
            }}
          >
            <span className="font-medium text-[var(--db-text)]">
              Clear this chat history?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleClear()}
                className="db-touch db-press rounded-lg px-3 font-medium text-white cursor-pointer"
                style={{ backgroundColor: 'var(--db-status-low)' }}
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="db-touch db-press rounded-lg border border-[var(--db-border-strong)] bg-[var(--db-surface)] px-3 font-medium text-[var(--db-text)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Calm disclaimer */}
        <div
          className="shrink-0 border-b px-4 py-1.5 text-center text-[11px] text-[var(--db-text-muted)]"
          style={{
            backgroundColor: 'var(--db-bg-subtle)',
            borderColor: 'var(--db-border)',
          }}
        >
          Warm guidance, not medical or therapy advice.
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.length === 0 && (
            <div className="db-card mx-auto mt-4 max-w-sm p-4 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--db-text)]">
                Ask anything about your day
              </p>
              <p className="text-xs leading-relaxed text-[var(--db-text-secondary)]">
                Try a morning plan, evening review, or natural logging like{' '}
                <span className="text-[var(--db-text)]">&ldquo;spent 250 on lunch&rdquo;</span>{' '}
                or{' '}
                <span className="text-[var(--db-text)]">&ldquo;ate 2 dosas, 1 tea&rdquo;</span>.
              </p>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const action = msg.pendingAction;
            const actionBusy = action ? actionBusyId === action.id : false;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} animate-fade-in`}
              >
                <div
                  className="max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-sm"
                  style={
                    isUser
                      ? {
                          backgroundColor: 'var(--db-accent-soft)',
                          borderColor: 'var(--db-accent-border)',
                          color: 'var(--db-text)',
                        }
                      : {
                          backgroundColor: 'var(--db-surface)',
                          borderColor: 'var(--db-border)',
                          color: 'var(--db-text)',
                        }
                  }
                >
                  <SafeMessageText content={msg.content} />

                  {msg.kind === 'fallback' && !isUser && (
                    <p className="mt-2 text-[11px] text-[var(--db-text-muted)]">
                      Offline rule-based suggestion
                    </p>
                  )}
                </div>

                {/* Pending log action confirmation card */}
                {action && (
                  <div
                    className="mt-2 w-full max-w-[88%] rounded-2xl border p-3 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--db-surface-elevated)',
                      borderColor:
                        action.status === 'pending'
                          ? 'var(--db-accent-border)'
                          : 'var(--db-border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--db-text-muted)]">
                          Log entry · {formatDisplayDate(action.targetDate)}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-[var(--db-text)]">
                          {action.summary}
                        </p>
                      </div>

                      {action.status === 'confirmed' && (
                        <span
                          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: 'var(--db-accent-soft)',
                            color: 'var(--db-accent)',
                          }}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Logged
                        </span>
                      )}
                      {action.status === 'dismissed' && (
                        <span
                          className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[var(--db-text-muted)]"
                          style={{ backgroundColor: 'var(--db-bg-subtle)' }}
                        >
                          Dismissed
                        </span>
                      )}
                    </div>

                    {action.status === 'pending' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleConfirm(msg.id, action)}
                          className="db-touch db-press inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium cursor-pointer disabled:opacity-45"
                          style={{
                            backgroundColor: 'var(--db-accent)',
                            color: 'var(--db-accent-contrast)',
                          }}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Confirm &amp; log
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleDismiss(msg.id, action.id)}
                          className="db-touch db-press inline-flex items-center justify-center rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-bg-subtle)] px-4 text-xs font-medium text-[var(--db-text-secondary)] cursor-pointer disabled:opacity-45"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div role="status" aria-label="Coach is thinking" className="flex items-start">
              <div
                className="inline-flex items-center gap-1.5 rounded-2xl border px-4 py-3"
                style={{
                  backgroundColor: 'var(--db-surface)',
                  borderColor: 'var(--db-border)',
                }}
              >
                <span
                  className="h-2 w-2 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--db-accent)' }}
                />
                <span
                  className="h-2 w-2 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--db-accent)', animationDelay: '150ms' }}
                />
                <span
                  className="h-2 w-2 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--db-accent)', animationDelay: '300ms' }}
                />
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Quick chips + input */}
        <div
          className="shrink-0 border-t px-4 pt-2.5 pb-3 space-y-2.5 safe-bottom"
          style={{
            backgroundColor: 'var(--db-surface)',
            borderColor: 'var(--db-border)',
          }}
        >
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {QUICK_ACTIONS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={isLoading}
                onClick={() => void handleQuickAction(chip.prompt, chip.kind)}
                className="db-touch db-press shrink-0 rounded-full border px-3.5 text-xs font-medium cursor-pointer transition-all duration-150 hover:border-[var(--db-accent)] hover:bg-[var(--db-accent-soft)] hover:text-[var(--db-accent)] disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--db-bg-subtle)',
                  borderColor: 'var(--db-border-strong)',
                  color: 'var(--db-text)',
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              disabled={isLoading}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask your coach or log something..."
              aria-label="Message Daily Balance Coach"
              className="db-input flex-1 text-sm"
            />
            <button
              type="submit"
              disabled={isLoading || !draft.trim()}
              aria-label="Send message"
              className="db-touch db-press inline-flex shrink-0 items-center justify-center rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--db-accent)',
                color: 'var(--db-accent-contrast)',
              }}
            >
              <Send className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawer, document.body) : drawer;
}
