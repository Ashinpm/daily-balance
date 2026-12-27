import { Bell, Coffee, Moon, Smartphone, X } from 'lucide-react';
import type { AppNudge } from '../services/reminders';

export interface NudgeBannerProps {
  nudges: AppNudge[];
  onDismiss: (id: string) => void;
  onAction?: (nudge: AppNudge) => void;
}

function getNudgeIcon(kind: AppNudge['kind']) {
  switch (kind) {
    case 'bedtime':
      return Moon;
    case 'screen_limit':
      return Smartphone;
    case 'break':
      return Coffee;
    default:
      return Bell;
  }
}

export function NudgeBanner({ nudges, onDismiss, onAction }: NudgeBannerProps) {
  if (nudges.length === 0) return null;

  return (
    <div className="space-y-2" aria-label="Gentle reminders">
      {nudges.map((nudge) => {
        const Icon = getNudgeIcon(nudge.kind);
        const isGentle = nudge.severity === 'gentle';

        return (
          <div
            key={nudge.id}
            role="status"
            className="db-card animate-fade-in flex items-start gap-3 p-3.5"
            style={{
              backgroundColor: isGentle ? 'var(--db-status-warn-soft)' : 'var(--db-accent-soft)',
              borderColor: isGentle ? 'rgba(217, 119, 6, 0.25)' : 'var(--db-accent-border)',
            }}
          >
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--db-surface)',
                color: isGentle ? 'var(--db-status-warn)' : 'var(--db-accent)',
              }}
              aria-hidden="true"
            >
              <Icon className="h-4.5 w-4.5" />
            </span>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div>
                <p className="text-sm font-medium text-[var(--db-text)] leading-tight">
                  {nudge.title}
                </p>
                <p className="mt-0.5 text-xs text-[var(--db-text-secondary)] leading-relaxed">
                  {nudge.body}
                </p>
              </div>

              {nudge.actionLabel && onAction && (
                <button
                  type="button"
                  onClick={() => onAction(nudge)}
                  className="db-touch db-press inline-flex items-center justify-center rounded-xl border px-3.5 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--db-surface)',
                    borderColor: isGentle ? 'rgba(217, 119, 6, 0.3)' : 'var(--db-accent-border)',
                    color: isGentle ? 'var(--db-status-warn)' : 'var(--db-accent)',
                  }}
                >
                  {nudge.actionLabel}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(nudge.id)}
              aria-label={`Dismiss ${nudge.title}`}
              className="db-touch db-press -mr-1.5 -mt-1.5 inline-flex shrink-0 items-center justify-center rounded-xl text-[var(--db-text-muted)] hover:text-[var(--db-text)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
