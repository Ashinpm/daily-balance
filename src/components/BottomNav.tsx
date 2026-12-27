import { CalendarDays, Home, Moon, Settings, Sparkles, Sun } from 'lucide-react';
import type { NavTab, ThemeMode } from '../types';

export interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCoach: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenCoach,
  theme,
  onToggleTheme,
}: BottomNavProps) {
  return (
    <>
      {/* Desktop Web-App Top Glass Navigation Bar (md+) */}
      <header className="db-glass-nav safe-top sticky top-0 z-30 hidden border-b md:block">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-6 lg:px-8">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <span
              className="relative flex h-3 w-3 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--db-accent)',
                boxShadow: '0 0 14px rgba(var(--db-accent-rgb), 0.75)',
              }}
              aria-hidden="true"
            />
            <span className="text-sm font-semibold tracking-tight text-[var(--db-text)]">
              Daily Balance
            </span>
          </div>

          {/* Center Pill Tabs */}
          <nav
            aria-label="Primary desktop"
            className="flex items-center gap-1 rounded-full border p-1"
            style={{
              backgroundColor: 'var(--db-bg-subtle)',
              borderColor: 'var(--db-border)',
            }}
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="db-press inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-all"
                  style={{
                    color: isActive ? 'var(--db-accent-text)' : 'var(--db-text-secondary)',
                    backgroundColor: isActive ? 'var(--db-accent-soft)' : 'transparent',
                    boxShadow: isActive
                      ? 'inset 0 0 0 1px var(--db-accent-border), 0 0 14px rgba(var(--db-accent-rgb), 0.16)'
                      : 'none',
                  }}
                >
                  <Icon className="h-4 w-4" strokeWidth={isActive ? 2.25 : 1.85} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Actions: Theme quick toggle + Coach CTA */}
          <div className="flex items-center gap-2">
            {onToggleTheme && theme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={
                  theme === 'amoled'
                    ? 'Switch to light theme'
                    : 'Switch to AMOLED black theme'
                }
                className="db-btn-pill !px-3"
              >
                {theme === 'amoled' ? (
                  <Sun className="h-4 w-4" style={{ color: 'var(--db-accent)' }} aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" style={{ color: 'var(--db-accent)' }} aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCoach}
              aria-label="Open Coach"
              className="db-btn-primary rounded-full px-4 text-sm"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Coach</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Floating Coach Button (< md) */}
      <button
        type="button"
        onClick={onOpenCoach}
        aria-label="Open Coach"
        className="db-fab db-press db-touch fixed right-4 z-30 flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold md:hidden"
        style={{
          bottom: 'calc(5.15rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>Coach</span>
      </button>

      {/* Mobile Bottom Tab Bar (< md) */}
      <nav
        aria-label="Primary"
        className="db-glass-nav safe-bottom fixed inset-x-0 bottom-0 z-20 border-t md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3 gap-1 px-2.5 py-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className="db-touch db-press flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-xs font-medium transition-all"
                style={{
                  color: isActive ? 'var(--db-accent-text)' : 'var(--db-text-muted)',
                  backgroundColor: isActive ? 'var(--db-accent-soft)' : 'transparent',
                  boxShadow: isActive
                    ? 'inset 0 0 0 1px var(--db-accent-border)'
                    : 'none',
                }}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
