import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Database,
  Download,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Moon,
  Palette,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ACCENT_OPTIONS,
  DEFAULT_SETTINGS,
  type AccentColor,
  type AppSettings,
  type ImportResult,
  type ThemeMode,
  type UserGoals,
} from '../types';
import { getTodayKey } from '../utils/dates';
import { NumberStepper } from '../components/NumberStepper';

export interface SettingsScreenProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void> | void;
  onExportData: (options?: { includeApiKey?: boolean }) => Promise<string>;
  onImportData: (json: string) => Promise<ImportResult>;
  onClearSampleData: () => Promise<void>;
  onLoadSampleData?: () => Promise<void>;
  onClearAllData: () => Promise<void>;
  scoreExplanationSlot?: React.ReactNode;
  notificationPermission?: NotificationPermission | 'unsupported';
  onRequestNotificationPermission?: () => Promise<void>;
  onSendTestNotification?: () => void;
  statusBanner?: string;
}

interface GoalFieldConfig {
  key: keyof UserGoals;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  unit?: string;
  allowDecimal?: boolean;
}

const GOAL_FIELDS: GoalFieldConfig[] = [
  {
    key: 'sleepHours',
    label: 'Sleep target',
    hint: 'Hours per night',
    min: 1,
    max: 14,
    step: 0.5,
    unit: 'h',
    allowDecimal: true,
  },
  {
    key: 'calorieTarget',
    label: 'Calorie target',
    hint: 'Daily energy goal',
    min: 500,
    max: 6000,
    step: 50,
    unit: 'kcal',
  },
  {
    key: 'proteinTarget',
    label: 'Protein target',
    hint: 'Daily grams',
    min: 10,
    max: 400,
    step: 5,
    unit: 'g',
  },
  {
    key: 'screenLimitHours',
    label: 'Screen time limit',
    hint: 'Total phone hours/day',
    min: 0.5,
    max: 16,
    step: 0.5,
    unit: 'h',
    allowDecimal: true,
  },
  {
    key: 'socialLimitHours',
    label: 'Social media limit',
    hint: 'Daily cap',
    min: 0,
    max: 12,
    step: 0.5,
    unit: 'h',
    allowDecimal: true,
  },
  {
    key: 'gymDaysPerWeek',
    label: 'Gym days / week',
    hint: 'Active training target',
    min: 0,
    max: 7,
    step: 1,
    unit: 'd',
  },
  {
    key: 'dailyBudget',
    label: 'Daily budget',
    hint: 'Comfortable spend cap',
    min: 0,
    max: 50000,
    step: 50,
    prefix: '₹',
  },
  {
    key: 'workLimitHours',
    label: 'Work / study limit',
    hint: 'Sustainable daily cap',
    min: 1,
    max: 18,
    step: 0.5,
    unit: 'h',
    allowDecimal: true,
  },
];

const MODEL_PRESETS = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'] as const;
const BREAK_INTERVALS = [0, 30, 45, 60, 90, 120] as const;

interface SwitchRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

function SwitchRow({ id, label, description, checked, disabled = false, onChange }: SwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm font-medium text-[var(--db-text)] cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-[var(--db-text-secondary)] mt-0.5 leading-relaxed">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="db-touch db-press shrink-0 inline-flex items-center justify-end cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
      >
        <span
          className="relative inline-flex h-7 w-12 items-center rounded-full border transition-all duration-200"
          style={{
            backgroundColor: checked ? 'var(--db-accent)' : 'var(--db-bg-subtle)',
            borderColor: checked ? 'var(--db-accent)' : 'var(--db-border-strong)',
          }}
        >
          <span
            className="inline-block h-5 w-5 rounded-full transition-transform duration-200"
            style={{
              backgroundColor: checked ? 'var(--db-accent-contrast)' : 'var(--db-text-secondary)',
              transform: checked ? 'translateX(22px)' : 'translateX(3px)',
            }}
          />
        </span>
      </button>
    </div>
  );
}

interface SectionHeadingProps {
  title: string;
  subtitle?: string;
}

function SectionHeading({ title, subtitle }: SectionHeadingProps) {
  return (
    <div className="px-1">
      <h2 className="text-sm font-semibold tracking-tight text-[var(--db-text)]">{title}</h2>
      {subtitle && (
        <p className="text-xs text-[var(--db-text-secondary)] mt-0.5">{subtitle}</p>
      )}
    </div>
  );
}

interface FeedbackMessage {
  tone: 'success' | 'error' | 'info';
  text: string;
}

function FeedbackNotice({ message }: { message: FeedbackMessage | null }) {
  if (!message) return null;
  const styles: Record<FeedbackMessage['tone'], { bg: string; border: string; color: string }> = {
    success: {
      bg: 'var(--db-accent-soft)',
      border: 'var(--db-accent-border)',
      color: 'var(--db-accent)',
    },
    error: {
      bg: 'var(--db-status-low-soft)',
      border: 'rgba(225, 29, 72, 0.25)',
      color: 'var(--db-status-low)',
    },
    info: {
      bg: 'var(--db-surface-elevated)',
      border: 'var(--db-border-strong)',
      color: 'var(--db-text-secondary)',
    },
  };
  const s = styles[message.tone];
  return (
    <div
      role={message.tone === 'error' ? 'alert' : 'status'}
      className="rounded-xl border px-3 py-2.5 text-xs leading-relaxed animate-fade-in"
      style={{ backgroundColor: s.bg, borderColor: s.border, color: s.color }}
    >
      {message.text}
    </div>
  );
}

function permissionLabel(permission: NotificationPermission | 'unsupported'): {
  text: string;
  tone: 'good' | 'warn' | 'muted';
} {
  switch (permission) {
    case 'granted':
      return { text: 'Allowed', tone: 'good' };
    case 'denied':
      return { text: 'Blocked in browser', tone: 'warn' };
    case 'unsupported':
      return { text: 'Not supported', tone: 'muted' };
    default:
      return { text: 'Not requested', tone: 'muted' };
  }
}

export function SettingsScreen({
  settings,
  onUpdateSettings,
  onExportData,
  onImportData,
  onClearSampleData,
  onLoadSampleData,
  onClearAllData,
  scoreExplanationSlot,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
  statusBanner,
}: SettingsScreenProps) {
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Coach state
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.geminiApiKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [modelDraft, setModelDraft] = useState(settings.geminiModel || DEFAULT_SETTINGS.geminiModel);
  const [aiFeedback, setAiFeedback] = useState<FeedbackMessage | null>(null);
  const [savingAi, setSavingAi] = useState(false);

  useEffect(() => {
    setApiKeyDraft(settings.geminiApiKey);
  }, [settings.geminiApiKey]);

  useEffect(() => {
    setModelDraft(settings.geminiModel || DEFAULT_SETTINGS.geminiModel);
  }, [settings.geminiModel]);

  // Sample data state
  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleFeedback, setSampleFeedback] = useState<FeedbackMessage | null>(null);

  // Backup / restore / clear all state
  const [includeApiKeyExport, setIncludeApiKeyExport] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<FeedbackMessage | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearAllBusy, setClearAllBusy] = useState(false);

  // Notifications busy state
  const [requestingPermission, setRequestingPermission] = useState(false);

  const detectedPermission: NotificationPermission | 'unsupported' =
    notificationPermission ??
    (typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported');

  const permBadge = permissionLabel(detectedPermission);
  const hasSavedKey = settings.geminiApiKey.trim().length > 0;
  const apiKeyDirty = apiKeyDraft.trim() !== settings.geminiApiKey.trim();
  const normalizedModel = modelDraft.trim() || DEFAULT_SETTINGS.geminiModel;
  const modelDirty = normalizedModel !== (settings.geminiModel || DEFAULT_SETTINGS.geminiModel);

  const handleThemeChange = (theme: ThemeMode) => {
    if (theme === settings.theme) return;
    void onUpdateSettings({ theme });
  };

  const handleAccentChange = (accentColor: AccentColor) => {
    if (accentColor === settings.accentColor) return;
    void onUpdateSettings({ accentColor });
  };

  const handleGoalChange = (key: keyof UserGoals, nextValue: number) => {
    if (nextValue === settings.goals[key]) return;
    void onUpdateSettings({
      goals: { ...settings.goals, [key]: nextValue },
    });
  };

  const handleSaveApiKey = async () => {
    setSavingAi(true);
    setAiFeedback(null);
    try {
      const trimmed = apiKeyDraft.trim();
      await onUpdateSettings({ geminiApiKey: trimmed });
      setAiFeedback({
        tone: 'success',
        text: trimmed
          ? 'Gemini API key saved locally in IndexedDB.'
          : 'Gemini API key removed from this device.',
      });
    } catch {
      setAiFeedback({ tone: 'error', text: 'Could not save API key. Please try again.' });
    } finally {
      setSavingAi(false);
    }
  };

  const handleClearApiKey = async () => {
    setSavingAi(true);
    setAiFeedback(null);
    try {
      setApiKeyDraft('');
      setShowApiKey(false);
      await onUpdateSettings({ geminiApiKey: '' });
      setAiFeedback({
        tone: 'info',
        text: 'API key cleared. Offline rule-based coach suggestions will be used.',
      });
    } catch {
      setAiFeedback({ tone: 'error', text: 'Could not clear API key. Please try again.' });
    } finally {
      setSavingAi(false);
    }
  };

  const handleSaveModel = async (model: string) => {
    const clean = model.trim() || DEFAULT_SETTINGS.geminiModel;
    setModelDraft(clean);
    setSavingAi(true);
    setAiFeedback(null);
    try {
      await onUpdateSettings({ geminiModel: clean });
      setAiFeedback({ tone: 'success', text: `Coach model set to ${clean}.` });
    } catch {
      setAiFeedback({ tone: 'error', text: 'Could not update model name.' });
    } finally {
      setSavingAi(false);
    }
  };

  const handleReminderPatch = (patch: Partial<AppSettings['reminders']>) => {
    void onUpdateSettings({
      reminders: { ...settings.reminders, ...patch },
    });
  };

  const handleRequestPermission = async () => {
    if (!onRequestNotificationPermission) return;
    setRequestingPermission(true);
    try {
      await onRequestNotificationPermission();
    } finally {
      setRequestingPermission(false);
    }
  };

  const handleConfirmClearSample = async () => {
    setSampleBusy(true);
    setSampleFeedback(null);
    try {
      await onClearSampleData();
      setConfirmClearSample(false);
      setSampleFeedback({
        tone: 'success',
        text: 'Sample data cleared. Your theme, goals, reminders, and API key were kept.',
      });
    } catch {
      setSampleFeedback({ tone: 'error', text: 'Could not clear sample data. Please try again.' });
    } finally {
      setSampleBusy(false);
    }
  };

  const handleLoadSample = async () => {
    if (!onLoadSampleData) return;
    setSampleBusy(true);
    setSampleFeedback(null);
    try {
      await onLoadSampleData();
      setSampleFeedback({
        tone: 'success',
        text: 'Loaded 21 days of sample entries to explore charts and scores.',
      });
    } catch {
      setSampleFeedback({ tone: 'error', text: 'Could not load sample data.' });
    } finally {
      setSampleBusy(false);
    }
  };

  const handleExport = async () => {
    setBackupBusy(true);
    setBackupFeedback(null);
    try {
      const json = await onExportData({ includeApiKey: includeApiKeyExport });
      const filename = `daily-balance-backup-${getTodayKey()}.json`;
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      }
      setBackupFeedback({
        tone: 'success',
        text: includeApiKeyExport
          ? `Exported ${filename} (includes your API key — store safely).`
          : `Exported ${filename} (API key excluded for safety).`,
      });
    } catch (err) {
      setBackupFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Export failed. Please try again.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBackupBusy(true);
    setBackupFeedback(null);
    try {
      const text = await file.text();
      const result = await onImportData(text);
      const parts = [
        `Imported ${result.logsImported} daily ${result.logsImported === 1 ? 'log' : 'logs'}`,
      ];
      if (result.messagesImported > 0) {
        parts.push(
          `${result.messagesImported} coach ${result.messagesImported === 1 ? 'message' : 'messages'}`
        );
      }
      if (result.settingsUpdated) {
        parts.push('settings updated');
      }
      const keyNote = result.apiKeyIncluded
        ? 'API key from backup was restored.'
        : 'Existing API key preserved because the backup omitted it.';
      setBackupFeedback({
        tone: 'success',
        text: `${parts.join(', ')}. ${keyNote}`,
      });
    } catch (err) {
      setBackupFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not import backup file.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setClearAllBusy(true);
    setBackupFeedback(null);
    try {
      await onClearAllData();
      setConfirmClearAll(false);
      setBackupFeedback({
        tone: 'info',
        text: 'All local logs, coach history, settings, and API keys have been cleared.',
      });
    } catch {
      setBackupFeedback({ tone: 'error', text: 'Could not clear local data. Please try again.' });
    } finally {
      setClearAllBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-4 pb-nav-safe md:px-6 lg:px-8 animate-fade-in">
      <header className="px-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--db-text)] md:text-3xl">
          Settings
        </h1>
        <p className="text-sm text-[var(--db-text-secondary)] mt-1">
          Appearance, personal goals, privacy, and local backups.
        </p>
      </header>

      {statusBanner && (
        <div
          role="status"
          className="db-card flex items-center gap-2.5 px-4 py-3 text-sm text-[var(--db-accent)] animate-fade-in"
          style={{
            backgroundColor: 'var(--db-accent-soft)',
            borderColor: 'var(--db-accent-border)',
          }}
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Responsive 2-column desktop bento layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        {/* Column A */}
        <div className="space-y-6">
          {/* 1. Appearance */}
          <section className="space-y-2.5" aria-labelledby={`${uid}-appearance`}>
            <div id={`${uid}-appearance`}>
              <SectionHeading
                title="Appearance"
                subtitle="Live night sky, accent palette, and ambient motion."
              />
            </div>
            <div className="db-card p-4 space-y-5">
              {/* Theme mode */}
              <div
                className="grid grid-cols-2 gap-2.5"
                role="group"
                aria-label="Theme selection"
              >
                {(
                  [
                    {
                      mode: 'amoled' as const,
                      title: 'Pure Black AMOLED',
                      subtitle: '#000000 · Live night sky',
                      bg: '#000000',
                      surface: '#141418',
                      dot:
                        ACCENT_OPTIONS.find((a) => a.id === settings.accentColor)?.amoled ??
                        '#2DD4BF',
                      Icon: Moon,
                    },
                    {
                      mode: 'light' as const,
                      title: 'Clean White',
                      subtitle: 'Soft daylight mist',
                      bg: '#F7F8FA',
                      surface: '#FFFFFF',
                      dot:
                        ACCENT_OPTIONS.find((a) => a.id === settings.accentColor)?.light ??
                        '#0D9488',
                      Icon: Sun,
                    },
                  ]
                ).map(({ mode, title, subtitle, bg, surface, dot, Icon }) => {
                  const selected = settings.theme === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleThemeChange(mode)}
                      className="db-touch db-press flex flex-col items-start gap-2.5 rounded-xl border p-3 text-left cursor-pointer transition-all duration-150 hover:border-[var(--db-accent)]"
                      style={{
                        backgroundColor: selected ? 'var(--db-accent-soft)' : 'var(--db-bg-subtle)',
                        borderColor: selected ? 'var(--db-accent)' : 'var(--db-border)',
                        boxShadow: selected ? '0 0 0 1px var(--db-accent-border)' : undefined,
                      }}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div
                          className="flex h-9 w-12 items-center justify-center gap-1 rounded-lg border"
                          style={{
                            backgroundColor: bg,
                            borderColor: 'rgba(128,128,128,0.28)',
                          }}
                          aria-hidden="true"
                        >
                          <span
                            className="h-4 w-5 rounded-[4px]"
                            style={{ backgroundColor: surface }}
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: dot }}
                          />
                        </div>
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: selected ? 'var(--db-accent)' : 'transparent',
                            color: selected ? 'var(--db-accent-contrast)' : 'var(--db-text-muted)',
                          }}
                          aria-hidden="true"
                        >
                          {selected ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-4 w-4" />}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[var(--db-text)] leading-tight">
                          {title}
                        </div>
                        <div className="text-[11px] text-[var(--db-text-secondary)] mt-0.5">
                          {subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Accent Color picker */}
              <div className="border-t border-[var(--db-border)] pt-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--db-text)]">
                  <Palette className="h-4 w-4 text-[var(--db-accent)]" aria-hidden="true" />
                  <span>Accent color</span>
                </div>

                <div
                  className="grid grid-cols-3 gap-2 sm:grid-cols-6"
                  role="group"
                  aria-label="Accent color selection"
                >
                  {ACCENT_OPTIONS.map((option) => {
                    const selected = settings.accentColor === option.id;
                    const swatchColor =
                      settings.theme === 'light' ? option.light : option.amoled;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Accent ${option.label}`}
                        onClick={() => handleAccentChange(option.id)}
                        className="db-touch db-press flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 cursor-pointer transition-all duration-150 hover:scale-[1.03]"
                        style={{
                          backgroundColor: selected
                            ? `rgba(${option.rgb}, 0.14)`
                            : 'var(--db-bg-subtle)',
                          borderColor: selected ? swatchColor : 'var(--db-border)',
                          boxShadow: selected
                            ? `0 0 18px rgba(${option.rgb}, 0.28)`
                            : undefined,
                        }}
                      >
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full transition-transform"
                          style={{
                            backgroundColor: swatchColor,
                            boxShadow: selected
                              ? `0 0 0 3px rgba(${option.rgb}, 0.25)`
                              : undefined,
                          }}
                          aria-hidden="true"
                        >
                          {selected && (
                            <Check
                              className="h-3.5 w-3.5"
                              style={{
                                color:
                                  settings.theme === 'light' ? '#FFFFFF' : '#09090B',
                              }}
                              strokeWidth={2.8}
                            />
                          )}
                        </span>
                        <span className="text-[11px] font-medium text-[var(--db-text)]">
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live ambient effects toggle */}
              <div className="border-t border-[var(--db-border)] pt-2">
                <SwitchRow
                  id={`${uid}-ambient-effects`}
                  label="Live ambient effects"
                  description="Starry night sky in AMOLED and gentle weather-like category animations."
                  checked={settings.ambientEffects}
                  onChange={(ambientEffects) => void onUpdateSettings({ ambientEffects })}
                />
              </div>
            </div>
          </section>

          {/* 3. AI Coach (Gemini) */}
          <section className="space-y-2.5" aria-labelledby={`${uid}-ai`}>
            <div id={`${uid}-ai`}>
              <SectionHeading
                title="AI Coach (Gemini)"
                subtitle="Bring your own key for conversational coaching and smart food estimates."
              />
            </div>
            <div className="db-card p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--db-text)]">
                  <KeyRound className="h-4 w-4 text-[var(--db-accent)]" aria-hidden="true" />
                  <span>Gemini API Key</span>
                </div>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: hasSavedKey ? 'var(--db-accent-soft)' : 'var(--db-bg-subtle)',
                    color: hasSavedKey ? 'var(--db-accent)' : 'var(--db-text-secondary)',
                    border: `1px solid ${hasSavedKey ? 'var(--db-accent-border)' : 'var(--db-border)'}`,
                  }}
                >
                  {hasSavedKey ? 'Saved locally' : 'Not set'}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      id={`${uid}-gemini-key`}
                      type={showApiKey ? 'text' : 'password'}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="AIza..."
                      aria-label="Gemini API key"
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                      className="db-input pr-12 text-sm"
                    />
                    <button
                      type="button"
                      aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                      aria-pressed={showApiKey}
                      onClick={() => setShowApiKey((prev) => !prev)}
                      className="db-touch db-press absolute right-0 top-0 inline-flex items-center justify-center rounded-xl text-[var(--db-text-secondary)] hover:text-[var(--db-text)] cursor-pointer"
                    >
                      {showApiKey ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingAi || !apiKeyDirty}
                    onClick={() => void handleSaveApiKey()}
                    className="db-touch db-press db-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'var(--db-accent)',
                      color: 'var(--db-accent-contrast)',
                    }}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Save key
                  </button>
                  {(hasSavedKey || apiKeyDraft.length > 0) && (
                    <button
                      type="button"
                      disabled={savingAi}
                      onClick={() => void handleClearApiKey()}
                      className="db-touch db-press inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-bg-subtle)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer hover:border-[var(--db-accent)] disabled:opacity-45"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Clear key
                    </button>
                  )}
                </div>
              </div>

              <div
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed text-[var(--db-text-secondary)]"
                style={{
                  backgroundColor: 'var(--db-bg-subtle)',
                  borderColor: 'var(--db-border)',
                }}
              >
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--db-accent)]"
                  aria-hidden="true"
                />
                <p>
                  Your key is stored only in IndexedDB on this device and sent directly to
                  Google&apos;s Gemini API. Never hard-coded.
                </p>
              </div>

              <div className="border-t border-[var(--db-border)] pt-4 space-y-2.5">
                <label
                  htmlFor={`${uid}-gemini-model`}
                  className="flex items-center gap-2 text-sm font-medium text-[var(--db-text)]"
                >
                  <Sparkles className="h-4 w-4 text-[var(--db-accent)]" aria-hidden="true" />
                  <span>Gemini model</span>
                </label>

                <div className="flex items-center gap-2">
                  <input
                    id={`${uid}-gemini-model`}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={DEFAULT_SETTINGS.geminiModel}
                    value={modelDraft}
                    onChange={(e) => setModelDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        void handleSaveModel(modelDraft);
                      }
                    }}
                    className="db-input text-sm"
                  />
                  <button
                    type="button"
                    disabled={savingAi || !modelDirty}
                    onClick={() => void handleSaveModel(modelDraft)}
                    className="db-touch db-press shrink-0 rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-bg-subtle)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer hover:border-[var(--db-accent)] disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Apply
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {MODEL_PRESETS.map((preset) => {
                    const active = (settings.geminiModel || DEFAULT_SETTINGS.geminiModel) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void handleSaveModel(preset)}
                        className="db-touch db-press rounded-full border px-3 text-xs font-medium cursor-pointer transition-all hover:border-[var(--db-accent)]"
                        style={{
                          backgroundColor: active ? 'var(--db-accent-soft)' : 'var(--db-bg-subtle)',
                          borderColor: active ? 'var(--db-accent-border)' : 'var(--db-border)',
                          color: active ? 'var(--db-accent)' : 'var(--db-text-secondary)',
                        }}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[var(--db-text-secondary)] leading-relaxed">
                  When offline or without a key, simple rule-based suggestions are used automatically.
                </p>
              </div>

              <FeedbackNotice message={aiFeedback} />
            </div>
          </section>

          {/* 5. Sample Data */}
          {(settings.sampleDataActive || onLoadSampleData) && (
            <section className="space-y-2.5" aria-labelledby={`${uid}-sample`}>
              <div id={`${uid}-sample`}>
                <SectionHeading
                  title="Sample Data"
                  subtitle="Try charts and daily scores without entering weeks of history."
                />
              </div>
              <div className="db-card p-4 space-y-3">
                {settings.sampleDataActive ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-[var(--db-text)]">
                        <Database className="h-4 w-4 text-[var(--db-accent)]" aria-hidden="true" />
                        <span>21-day sample data loaded</span>
                      </div>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: 'var(--db-accent-soft)',
                          color: 'var(--db-accent)',
                          border: '1px solid var(--db-accent-border)',
                        }}
                      >
                        Active
                      </span>
                    </div>
                    <p className="text-xs text-[var(--db-text-secondary)] leading-relaxed">
                      Clearing removes the sample days and keeps your theme, goals, reminders, and
                      Gemini API key intact.
                    </p>
                    {!confirmClearSample ? (
                      <button
                        type="button"
                        disabled={sampleBusy}
                        onClick={() => setConfirmClearSample(true)}
                        className="db-touch db-press inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-bg-subtle)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer hover:border-[var(--db-accent)] disabled:opacity-45"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Clear sample data
                      </button>
                    ) : (
                      <div
                        className="rounded-xl border p-3 space-y-2.5 animate-fade-in"
                        style={{
                          backgroundColor: 'var(--db-bg-subtle)',
                          borderColor: 'var(--db-border-strong)',
                        }}
                      >
                        <p className="text-xs font-medium text-[var(--db-text)]">
                          Clear all sample logs now? Your theme, goals, reminders, and API key will
                          be kept.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={sampleBusy}
                            onClick={() => void handleConfirmClearSample()}
                            className="db-touch db-press db-btn-primary rounded-xl px-4 text-sm font-medium cursor-pointer disabled:opacity-45"
                            style={{
                              backgroundColor: 'var(--db-accent)',
                              color: 'var(--db-accent-contrast)',
                            }}
                          >
                            {sampleBusy ? 'Clearing…' : 'Confirm clear'}
                          </button>
                          <button
                            type="button"
                            disabled={sampleBusy}
                            onClick={() => setConfirmClearSample(false)}
                            className="db-touch db-press rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-surface)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer"
                          >
                            Keep sample data
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-xs text-[var(--db-text-secondary)] leading-relaxed">
                      Load 21 days of realistic example entries to explore charts and scores right
                      away.
                    </p>
                    <button
                      type="button"
                      disabled={sampleBusy}
                      onClick={() => void handleLoadSample()}
                      className="db-touch db-press inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--db-accent-border)] px-4 text-sm font-medium text-[var(--db-accent)] cursor-pointer hover:border-[var(--db-accent)] disabled:opacity-45"
                      style={{ backgroundColor: 'var(--db-accent-soft)' }}
                    >
                      <Database className="h-4 w-4" aria-hidden="true" />
                      {sampleBusy ? 'Loading…' : 'Load 21-day sample data'}
                    </button>
                  </>
                )}

                <FeedbackNotice message={sampleFeedback} />
              </div>
            </section>
          )}
        </div>

        {/* Column B */}
        <div className="space-y-6">
          {/* 2. Daily Goals */}
          <section className="space-y-2.5" aria-labelledby={`${uid}-goals`}>
            <div id={`${uid}-goals`}>
              <SectionHeading
                title="Daily Goals"
                subtitle="Changes save instantly and guide your daily balance."
              />
            </div>
            <div className="db-card p-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {GOAL_FIELDS.map((field) => (
                <div
                  key={field.key}
                  className="rounded-xl border p-3 space-y-2"
                  style={{
                    backgroundColor: 'var(--db-bg-subtle)',
                    borderColor: 'var(--db-border)',
                  }}
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--db-text)] leading-tight">
                      {field.label}
                    </p>
                    <p className="text-[11px] text-[var(--db-text-secondary)] mt-0.5">
                      {field.hint}
                    </p>
                  </div>
                  <NumberStepper
                    value={settings.goals[field.key]}
                    onChange={(next) => handleGoalChange(field.key, next)}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    prefix={field.prefix}
                    unit={field.unit}
                    ariaLabel={field.label}
                    allowDecimal={field.allowDecimal}
                    size="sm"
                    className="w-full"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 4. Reminders & Notifications */}
          <section className="space-y-2.5" aria-labelledby={`${uid}-reminders`}>
            <div id={`${uid}-reminders`}>
              <SectionHeading
                title="Reminders & Notifications"
                subtitle="Gentle nudges to stay consistent without noise."
              />
            </div>
            <div className="db-card p-4 space-y-3">
              <SwitchRow
                id={`${uid}-nudges-enabled`}
                label="In-app nudges"
                description="Show calm reminders inside Daily Balance while you use it."
                checked={settings.reminders.enabled}
                onChange={(enabled) => handleReminderPatch({ enabled })}
              />

              <div className="grid grid-cols-1 gap-3 border-t border-[var(--db-border)] pt-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--db-text-secondary)]">
                    Missing entries reminder
                  </span>
                  <input
                    type="time"
                    aria-label="Missing entries reminder time"
                    disabled={!settings.reminders.enabled}
                    value={settings.reminders.missingEntriesTime}
                    onChange={(e) => handleReminderPatch({ missingEntriesTime: e.target.value })}
                    className="db-input text-sm disabled:opacity-45"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--db-text-secondary)]">
                    Bedtime reminder
                  </span>
                  <input
                    type="time"
                    aria-label="Bedtime reminder time"
                    disabled={!settings.reminders.enabled}
                    value={settings.reminders.bedtimeReminderTime}
                    onChange={(e) => handleReminderPatch({ bedtimeReminderTime: e.target.value })}
                    className="db-input text-sm disabled:opacity-45"
                  />
                </label>
              </div>

              <div className="border-t border-[var(--db-border)] pt-2">
                <SwitchRow
                  id={`${uid}-screen-alert`}
                  label="Screen limit alert"
                  description="Nudge when logged screen or social time passes your goal."
                  checked={settings.reminders.screenLimitAlert}
                  disabled={!settings.reminders.enabled}
                  onChange={(screenLimitAlert) => handleReminderPatch({ screenLimitAlert })}
                />
              </div>

              <div className="border-t border-[var(--db-border)] pt-3 space-y-2">
                <span className="block text-sm font-medium text-[var(--db-text)]">
                  Break interval
                </span>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Break interval">
                  {BREAK_INTERVALS.map((minutes) => {
                    const active = settings.reminders.breakIntervalMinutes === minutes;
                    return (
                      <button
                        key={minutes}
                        type="button"
                        aria-pressed={active}
                        disabled={!settings.reminders.enabled}
                        onClick={() => handleReminderPatch({ breakIntervalMinutes: minutes })}
                        className="db-touch db-press rounded-full border px-3 text-xs font-medium cursor-pointer transition-all hover:border-[var(--db-accent)] disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: active ? 'var(--db-accent-soft)' : 'var(--db-bg-subtle)',
                          borderColor: active ? 'var(--db-accent-border)' : 'var(--db-border)',
                          color: active ? 'var(--db-accent)' : 'var(--db-text-secondary)',
                        }}
                      >
                        {minutes === 0 ? 'Off' : `${minutes} min`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[var(--db-border)] pt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--db-text-secondary)]">
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Browser permission</span>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor:
                        permBadge.tone === 'good'
                          ? 'var(--db-accent-soft)'
                          : permBadge.tone === 'warn'
                            ? 'var(--db-status-warn-soft)'
                            : 'var(--db-bg-subtle)',
                      color:
                        permBadge.tone === 'good'
                          ? 'var(--db-accent)'
                          : permBadge.tone === 'warn'
                            ? 'var(--db-status-warn)'
                            : 'var(--db-text-secondary)',
                    }}
                  >
                    {permBadge.text}
                  </span>
                </div>

                <SwitchRow
                  id={`${uid}-browser-notifs`}
                  label="Optional browser notifications"
                  description="Show native notifications alongside in-app nudges while this tab is open."
                  checked={settings.reminders.browserNotifications}
                  disabled={!settings.reminders.enabled || detectedPermission === 'unsupported'}
                  onChange={(browserNotifications) => handleReminderPatch({ browserNotifications })}
                />

                <div className="flex flex-wrap gap-2">
                  {onRequestNotificationPermission && detectedPermission === 'default' && (
                    <button
                      type="button"
                      disabled={requestingPermission}
                      onClick={() => void handleRequestPermission()}
                      className="db-touch db-press inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--db-accent-border)] px-4 text-sm font-medium text-[var(--db-accent)] cursor-pointer hover:border-[var(--db-accent)] disabled:opacity-45"
                      style={{ backgroundColor: 'var(--db-accent-soft)' }}
                    >
                      <Bell className="h-4 w-4" aria-hidden="true" />
                      {requestingPermission ? 'Requesting…' : 'Allow notifications'}
                    </button>
                  )}
                  {onSendTestNotification && detectedPermission === 'granted' && (
                    <button
                      type="button"
                      onClick={onSendTestNotification}
                      className="db-touch db-press inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-bg-subtle)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer hover:border-[var(--db-accent)]"
                    >
                      Send test notification
                    </button>
                  )}
                </div>
              </div>

              {/* Required honest background-notification notice */}
              <div
                role="note"
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--db-status-warn-soft)',
                  borderColor: 'rgba(217, 119, 6, 0.24)',
                  color: 'var(--db-text)',
                }}
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--db-status-warn)' }}
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium">What won&apos;t work when the app is closed</p>
                  <p className="text-[var(--db-text-secondary)]">
                    Because Daily Balance runs entirely on your device with no backend server,
                    scheduled reminders and bedtime/break notifications only fire while the app is
                    open in a tab or active window. True push notifications when the app is closed
                    require a server.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 6. Backup & Restore (JSON) */}
          <section className="space-y-2.5" aria-labelledby={`${uid}-backup`}>
            <div id={`${uid}-backup`}>
              <SectionHeading
                title="Backup & Restore (JSON)"
                subtitle="Everything stays on this device unless you choose to export it."
              />
            </div>
            <div className="db-card p-4 space-y-4">
              <div className="space-y-3">
                <label
                  htmlFor={`${uid}-include-key`}
                  className="db-touch flex items-start gap-3 rounded-xl border border-[var(--db-border)] bg-[var(--db-bg-subtle)] p-3 cursor-pointer"
                >
                  <input
                    id={`${uid}-include-key`}
                    type="checkbox"
                    checked={includeApiKeyExport}
                    onChange={(e) => setIncludeApiKeyExport(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--db-accent)]"
                  />
                  <span className="text-xs leading-relaxed text-[var(--db-text)]">
                    Include Gemini API key in export
                    <span className="block text-[var(--db-text-secondary)] mt-0.5">
                      Off by default so backups are safer to store or move between devices.
                    </span>
                  </span>
                </label>

                {includeApiKeyExport && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border p-3 text-xs leading-relaxed animate-fade-in"
                    style={{
                      backgroundColor: 'var(--db-status-warn-soft)',
                      borderColor: 'rgba(217, 119, 6, 0.28)',
                      color: 'var(--db-text)',
                    }}
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: 'var(--db-status-warn)' }}
                      aria-hidden="true"
                    />
                    <span>
                      This JSON file will contain your plain-text Gemini API key. Keep it private
                      and never upload it to shared folders.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleExport()}
                    className="db-touch db-press db-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium cursor-pointer disabled:opacity-45"
                    style={{
                      backgroundColor: 'var(--db-accent)',
                      color: 'var(--db-accent-contrast)',
                    }}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Export JSON
                  </button>

                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="db-touch db-press inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-bg-subtle)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer hover:border-[var(--db-accent)] disabled:opacity-45"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Import JSON
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    aria-label="Import backup JSON file"
                    className="sr-only"
                    onChange={(e) => void handleImportFile(e)}
                  />
                </div>

                <p className="text-xs text-[var(--db-text-secondary)]">
                  Importing validates your backup and keeps your existing API key if the file omits
                  it.
                </p>
              </div>

              <FeedbackNotice message={backupFeedback} />

              {/* Clear all data */}
              <div className="border-t border-[var(--db-border)] pt-4 space-y-2.5">
                {!confirmClearAll ? (
                  <button
                    type="button"
                    disabled={clearAllBusy}
                    onClick={() => setConfirmClearAll(true)}
                    className="db-touch db-press inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium cursor-pointer disabled:opacity-45"
                    style={{
                      backgroundColor: 'var(--db-status-low-soft)',
                      borderColor: 'rgba(225, 29, 72, 0.25)',
                      color: 'var(--db-status-low)',
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Clear all local data
                  </button>
                ) : (
                  <div
                    role="alertdialog"
                    aria-label="Confirm clearing all local data"
                    className="rounded-xl border p-3.5 space-y-3 animate-fade-in"
                    style={{
                      backgroundColor: 'var(--db-status-low-soft)',
                      borderColor: 'rgba(225, 29, 72, 0.30)',
                    }}
                  >
                    <p className="text-xs font-medium text-[var(--db-text)] leading-relaxed">
                      Delete everything on this device? This removes all daily logs, coach history,
                      saved goals, reminders, and your Gemini API key. Export a JSON backup first
                      if you want a copy.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={clearAllBusy}
                        onClick={() => void handleConfirmClearAll()}
                        className="db-touch db-press rounded-xl px-4 text-sm font-medium cursor-pointer disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--db-status-low)',
                          color: '#FFFFFF',
                        }}
                      >
                        {clearAllBusy ? 'Deleting…' : 'Delete everything'}
                      </button>
                      <button
                        type="button"
                        disabled={clearAllBusy}
                        onClick={() => setConfirmClearAll(false)}
                        className="db-touch db-press rounded-xl border border-[var(--db-border-strong)] bg-[var(--db-surface)] px-4 text-sm font-medium text-[var(--db-text)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* 7. How the Score Works (full width below bento columns) */}
      <section className="space-y-2.5" aria-labelledby={`${uid}-score-info`}>
        <div id={`${uid}-score-info`}>
          <SectionHeading title="How the Score Works" />
        </div>
        {scoreExplanationSlot ? (
          scoreExplanationSlot
        ) : (
          <div className="db-card flex items-start gap-3 p-4 text-xs leading-relaxed text-[var(--db-text-secondary)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--db-accent)]"
              aria-hidden="true"
            />
            <p>
              Your 0–100 daily balance score blends sleep, food, screen time, movement, money,
              mind, and work against the goals above. Detailed weights and formula explanations
              will appear here when scoring is enabled in Stage 2.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
