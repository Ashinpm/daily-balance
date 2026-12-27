import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AmbientSky } from './components/AmbientSky';
import { BottomNav } from './components/BottomNav';
import { CoachDrawer } from './components/CoachDrawer';
import { NudgeBanner } from './components/NudgeBanner';
import { ScoreExplanationCard } from './components/ScoreExplanationCard';
import {
  DailyScoreCard,
  StreaksBar,
  TopImprovementsCard,
} from './components/TodayInsights';
import { countLoggedAreas } from './components/log/shared';
import {
  clearSampleData,
  generateSampleLogs,
  seedSampleDataIfEmpty,
} from './db/sampleData';
import {
  applyAccent,
  applyAmbientEffects,
  applyTheme,
  clearAllData,
  clearCoachMessages,
  exportDataJSON,
  getAllDailyLogs,
  getCoachMessages,
  getSettings,
  importDataJSON,
  readStoredAccentSync,
  readStoredAmbientSync,
  readStoredThemeSync,
  saveCoachMessage,
  saveDailyLog,
  saveManyDailyLogs,
  updateSettings,
} from './db/storage';
import { CalendarScreen } from './screens/CalendarScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';
import { applyPendingAction } from './services/coachFallback';
import { askCoach, estimateFoodWithGemini } from './services/gemini';
import {
  evaluateReminders,
  sendBrowserNotification,
  type AppNudge,
} from './services/reminders';
import {
  DEFAULT_SETTINGS,
  createEmptyDailyLog,
  type AppSettings,
  type AreaKey,
  type CoachMessage,
  type CoachMessageKind,
  type DailyLog,
  type ImportResult,
  type NavTab,
  type PendingLogAction,
  type ThemeMode,
} from './types';
import { getTodayKey } from './utils/dates';
import type { FoodEstimateResult } from './utils/foodEstimator';
import {
  calculateDayScore,
  calculateStreaks,
  getTopImprovements,
} from './utils/scoring';

function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

function createMessageId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredThemeSync());
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    theme: readStoredThemeSync(),
    accentColor: readStoredAccentSync(),
    ambientEffects: readStoredAmbientSync(),
  }));
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | undefined>(undefined);
  const [focusArea, setFocusArea] = useState<{ area: AreaKey; seq: number } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getNotificationPermissionState());

  // Reminders clock & dismissal state
  const [now, setNow] = useState<Date>(() => new Date());
  const [dismissedNudgeIds, setDismissedNudgeIds] = useState<Set<string>>(() => new Set());
  const breakResetAtRef = useRef<number>(Date.now());
  const notifiedNudgeKeysRef = useRef<Set<string>>(new Set());

  const todayKey = getTodayKey(now);
  const statusTimerRef = useRef<number | null>(null);

  const showStatus = useCallback((message: string) => {
    setStatusBanner(message);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusBanner(undefined);
      statusTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  // Track online/offline status cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Tick every 60 seconds to re-evaluate time-based reminders while the app is open
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const refreshFromDB = useCallback(async () => {
    const [loadedSettings, loadedLogs, loadedMessages] = await Promise.all([
      getSettings(),
      getAllDailyLogs(),
      getCoachMessages(),
    ]);
    applyTheme(loadedSettings.theme);
    applyAccent(loadedSettings.accentColor);
    applyAmbientEffects(loadedSettings.ambientEffects);
    setTheme(loadedSettings.theme);
    setSettings(loadedSettings);
    setLogs(loadedLogs);
    setCoachMessages(loadedMessages);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await seedSampleDataIfEmpty(todayKey);
        const [loadedSettings, loadedLogs, loadedMessages] = await Promise.all([
          getSettings(),
          getAllDailyLogs(),
          getCoachMessages(),
        ]);
        if (cancelled) return;
        applyTheme(loadedSettings.theme);
        applyAccent(loadedSettings.accentColor);
        applyAmbientEffects(loadedSettings.ambientEffects);
        setTheme(loadedSettings.theme);
        setSettings(loadedSettings);
        setLogs(loadedLogs);
        setCoachMessages(loadedMessages);
      } catch (err) {
        console.error('[Daily Balance] Failed to load local data:', err);
        if (!cancelled) {
          setStorageError('Could not load local storage. Data changes may not persist.');
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [todayKey]);

  const handleUpdateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const nextOptimistic: AppSettings = {
        ...settings,
        ...patch,
        goals: patch.goals ? { ...settings.goals, ...patch.goals } : settings.goals,
        reminders: patch.reminders
          ? { ...settings.reminders, ...patch.reminders }
          : settings.reminders,
      };
      if (patch.theme) {
        setTheme(patch.theme);
        applyTheme(patch.theme);
      }
      if (patch.accentColor) {
        applyAccent(patch.accentColor);
      }
      if (typeof patch.ambientEffects === 'boolean') {
        applyAmbientEffects(patch.ambientEffects);
      }
      setSettings(nextOptimistic);
      try {
        const persisted = await updateSettings(patch);
        setSettings(persisted);
        setTheme(persisted.theme);
        setStorageError(null);
      } catch (err) {
        console.error('[Daily Balance] Failed to save settings:', err);
        setStorageError('Could not save settings locally.');
      }
    },
    [settings]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = theme === 'amoled' ? 'light' : 'amoled';
    void handleUpdateSettings({ theme: next });
  }, [handleUpdateSettings, theme]);

  const handleChangeLog = useCallback((nextLog: DailyLog) => {
    const stamped: DailyLog = { ...nextLog, updatedAt: new Date().toISOString() };
    setLogs((prev) => {
      const idx = prev.findIndex((item) => item.date === stamped.date);
      if (idx === -1) {
        return [...prev, stamped].sort((a, b) => a.date.localeCompare(b.date));
      }
      const copy = prev.slice();
      copy[idx] = stamped;
      return copy;
    });
    void saveDailyLog(stamped).catch((err) => {
      console.error('[Daily Balance] Failed to save daily log:', err);
      setStorageError('Could not save your latest entry locally.');
    });
  }, []);

  const handleJumpToArea = useCallback((area: AreaKey) => {
    setActiveTab('today');
    setFocusArea((prev) => ({ area, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleEstimateFood = useCallback(
    async (text: string): Promise<FoodEstimateResult | null> => {
      if (!isOnline || !settings.geminiApiKey.trim()) return null;
      return estimateFoodWithGemini(text, settings.geminiApiKey, settings.geminiModel);
    },
    [isOnline, settings.geminiApiKey, settings.geminiModel]
  );

  // Coach actions
  const handleSendCoachMessage = useCallback(
    async (text: string, kind: CoachMessageKind = 'chat') => {
      const trimmed = text.trim();
      if (!trimmed || coachLoading) return;

      const userMsg: CoachMessage = {
        id: createMessageId('msg-u'),
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
        kind,
      };
      const nextHistory = [...coachMessages, userMsg];
      setCoachMessages(nextHistory);
      void saveCoachMessage(userMsg).catch((err) => {
        console.error('[Daily Balance] Failed to save coach message:', err);
      });

      setCoachLoading(true);
      try {
        const reply = await askCoach({
          userMessage: trimmed,
          kind,
          goals: settings.goals,
          logs,
          history: nextHistory,
          apiKey: settings.geminiApiKey,
          model: settings.geminiModel,
          todayKey,
        });
        const assistantMsg: CoachMessage = {
          id: createMessageId('msg-a'),
          role: 'assistant',
          content: reply.content,
          createdAt: new Date().toISOString(),
          kind: reply.kind,
          ...(reply.pendingAction ? { pendingAction: reply.pendingAction } : {}),
        };
        setCoachMessages((prev) => [...prev, assistantMsg]);
        void saveCoachMessage(assistantMsg).catch((err) => {
          console.error('[Daily Balance] Failed to save coach reply:', err);
        });
      } catch (err) {
        console.error('[Daily Balance] Coach request failed:', err);
      } finally {
        setCoachLoading(false);
      }
    },
    [coachLoading, coachMessages, logs, settings.geminiApiKey, settings.geminiModel, settings.goals, todayKey]
  );

  const handleConfirmCoachAction = useCallback(
    async (messageId: string, action: PendingLogAction) => {
      const targetLog =
        logs.find((entry) => entry.date === action.targetDate) ??
        createEmptyDailyLog(action.targetDate);
      const updatedLog = applyPendingAction(targetLog, action);
      handleChangeLog(updatedLog);

      const existing = coachMessages.find(
        (msg) => msg.id === messageId && msg.pendingAction
      );
      const updatedMessage: CoachMessage | undefined = existing?.pendingAction
        ? {
            ...existing,
            pendingAction: { ...existing.pendingAction, status: 'confirmed' },
          }
        : undefined;

      setCoachMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.pendingAction) return msg;
          return {
            ...msg,
            pendingAction: { ...msg.pendingAction, status: 'confirmed' },
          };
        })
      );
      if (updatedMessage) {
        await saveCoachMessage(updatedMessage);
      }
      showStatus(`Logged: ${action.summary}`);
    },
    [coachMessages, handleChangeLog, logs, showStatus]
  );

  const handleDismissCoachAction = useCallback(
    async (messageId: string, actionId: string) => {
      const existing = coachMessages.find(
        (msg) => msg.id === messageId && msg.pendingAction?.id === actionId
      );
      const updatedMessage: CoachMessage | undefined = existing?.pendingAction
        ? {
            ...existing,
            pendingAction: { ...existing.pendingAction, status: 'dismissed' },
          }
        : undefined;

      setCoachMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.pendingAction || msg.pendingAction.id !== actionId) {
            return msg;
          }
          return {
            ...msg,
            pendingAction: { ...msg.pendingAction, status: 'dismissed' },
          };
        })
      );
      if (updatedMessage) {
        await saveCoachMessage(updatedMessage);
      }
    },
    [coachMessages]
  );

  const handleClearCoachHistory = useCallback(async () => {
    await clearCoachMessages();
    setCoachMessages([]);
    showStatus('Coach conversation cleared.');
  }, [showStatus]);

  // Settings / Backup actions
  const handleExportData = useCallback(async (options?: { includeApiKey?: boolean }) => {
    return exportDataJSON(options);
  }, []);

  const handleImportData = useCallback(
    async (json: string): Promise<ImportResult> => {
      const result = await importDataJSON(json);
      await refreshFromDB();
      showStatus(
        `Restored ${result.logsImported} daily ${result.logsImported === 1 ? 'log' : 'logs'}.`
      );
      return result;
    },
    [refreshFromDB, showStatus]
  );

  const handleClearSampleData = useCallback(async () => {
    await clearSampleData();
    await refreshFromDB();
    showStatus('Sample data cleared. Your preferences and API key were kept.');
  }, [refreshFromDB, showStatus]);

  const handleLoadSampleData = useCallback(async () => {
    const sampleLogs = generateSampleLogs(todayKey);
    await saveManyDailyLogs(sampleLogs);
    await updateSettings({ sampleDataActive: true });
    await refreshFromDB();
    showStatus('Loaded 21 days of sample data.');
  }, [refreshFromDB, showStatus, todayKey]);

  const handleClearAllData = useCallback(async () => {
    await clearAllData();
    await refreshFromDB();
    showStatus('All local data cleared.');
  }, [refreshFromDB, showStatus]);

  const handleRequestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  }, []);

  const handleSendTestNotification = useCallback(() => {
    if (
      typeof window === 'undefined' ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    ) {
      return;
    }
    sendBrowserNotification(
      'Daily Balance',
      'Notifications work while the app is open on this device.',
      'daily-balance-test'
    );
  }, []);

  // Derived today metrics
  const todayLog = useMemo(
    () => logs.find((entry) => entry.date === todayKey) ?? createEmptyDailyLog(todayKey),
    [logs, todayKey]
  );

  const todayBreakdown = useMemo(
    () => calculateDayScore(todayLog, settings.goals),
    [todayLog, settings.goals]
  );

  const loggedCount = useMemo(() => countLoggedAreas(todayLog), [todayLog]);

  const streaks = useMemo(
    () => calculateStreaks(logs, settings.goals, todayKey),
    [logs, settings.goals, todayKey]
  );

  const topImprovements = useMemo(
    () => getTopImprovements(todayLog, logs, settings.goals),
    [todayLog, logs, settings.goals]
  );

  // Reminders & in-app nudges
  const minutesSinceBreak = Math.max(0, (now.getTime() - breakResetAtRef.current) / 60_000);
  const activeNudges = useMemo(
    () =>
      ready
        ? evaluateReminders({
            now,
            log: todayLog,
            goals: settings.goals,
            settings,
            dismissedIds: dismissedNudgeIds,
            minutesSinceBreak,
          })
        : [],
    [ready, now, todayLog, settings, dismissedNudgeIds, minutesSinceBreak]
  );

  // Fire optional browser notifications at most once per nudge id per day while app is open
  useEffect(() => {
    if (!ready || !settings.reminders.enabled || !settings.reminders.browserNotifications) return;
    if (notificationPermission !== 'granted') return;
    for (const nudge of activeNudges) {
      const dedupeKey = `${todayKey}:${nudge.id}`;
      if (notifiedNudgeKeysRef.current.has(dedupeKey)) continue;
      const sent = sendBrowserNotification(nudge.title, nudge.body, dedupeKey);
      if (sent) {
        notifiedNudgeKeysRef.current.add(dedupeKey);
      }
    }
  }, [
    ready,
    activeNudges,
    settings.reminders.enabled,
    settings.reminders.browserNotifications,
    notificationPermission,
    todayKey,
  ]);

  const handleDismissNudge = useCallback((id: string) => {
    if (id.startsWith('break:')) {
      breakResetAtRef.current = Date.now();
    }
    setDismissedNudgeIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const handleNudgeAction = useCallback(
    (nudge: AppNudge) => {
      if (nudge.actionArea === 'coach') {
        setCoachOpen(true);
      } else if (nudge.actionArea) {
        handleJumpToArea(nudge.actionArea);
      }
    },
    [handleJumpToArea]
  );

  const settingsBanner =
    statusBanner ?? (!isOnline ? 'You are offline — logging and local coach guide work normally.' : undefined);

  return (
    <div
      className="relative min-h-dvh w-full overflow-x-clip"
      style={{ backgroundColor: 'var(--db-bg)', color: 'var(--db-text)' }}
    >
      {/* Full-viewport live ambient sky / daylight mist */}
      <AmbientSky
        theme={settings.theme}
        accent={settings.accentColor}
        enabled={settings.ambientEffects}
      />

      <div className="relative z-10 flex min-h-dvh w-full flex-col">
        {/* Desktop Web-App Top Nav Bar + Mobile Floating Nav & Coach Button */}
        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenCoach={() => setCoachOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        {/* Mobile-only minimal brand bar + instant theme toggle */}
        <header className="safe-top mx-auto flex w-full max-w-[1440px] items-center justify-between px-4 pt-3 pb-1 md:hidden">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: 'var(--db-accent)',
                boxShadow: '0 0 12px rgba(var(--db-accent-rgb), 0.75)',
              }}
              aria-hidden="true"
            />
            <span
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--db-accent-text)' }}
            >
              Daily Balance
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'amoled'
                ? 'Switch to light theme'
                : 'Switch to AMOLED black theme'
            }
            className="db-card db-touch db-press flex items-center justify-center rounded-full px-3"
          >
            {theme === 'amoled' ? (
              <Sun
                className="h-4 w-4"
                style={{ color: 'var(--db-accent)' }}
                aria-hidden="true"
              />
            ) : (
              <Moon
                className="h-4 w-4"
                style={{ color: 'var(--db-accent)' }}
                aria-hidden="true"
              />
            )}
          </button>
        </header>

        {storageError && (
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-2 md:px-6 lg:px-8">
            <div
              role="alert"
              className="rounded-2xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--db-status-low-soft)',
                color: 'var(--db-status-low)',
                border: '1px solid var(--db-border-strong)',
              }}
            >
              {storageError}
            </div>
          </div>
        )}

        {/* Main content */}
        <div className="flex-1 w-full">
          {!ready ? (
            <div className="mx-auto w-full max-w-[1440px] px-4 pt-8 pb-nav-safe md:px-6 lg:px-8">
              <div
                className="db-card p-6 text-center text-sm"
                style={{ color: 'var(--db-text-muted)' }}
              >
                Loading your local data...
              </div>
            </div>
          ) : activeTab === 'today' ? (
            <TodayScreen
              log={todayLog}
              goals={settings.goals}
              sampleDataActive={settings.sampleDataActive}
              onChangeLog={handleChangeLog}
              onEstimateFood={handleEstimateFood}
              focusArea={focusArea}
              nudgesSlot={
                <NudgeBanner
                  nudges={activeNudges}
                  onDismiss={handleDismissNudge}
                  onAction={handleNudgeAction}
                />
              }
              scoreSlot={
                <DailyScoreCard
                  breakdown={todayBreakdown}
                  loggedCount={loggedCount}
                  onShowExplanation={() => setActiveTab('settings')}
                />
              }
              streaksSlot={<StreaksBar streaks={streaks} />}
              insightsSlot={
                <TopImprovementsCard
                  items={topImprovements}
                  onJumpToArea={handleJumpToArea}
                />
              }
            />
          ) : activeTab === 'calendar' ? (
            <CalendarScreen
              logs={logs}
              goals={settings.goals}
              onChangeLog={handleChangeLog}
              onEstimateFood={handleEstimateFood}
            />
          ) : (
            <SettingsScreen
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onExportData={handleExportData}
              onImportData={handleImportData}
              onClearSampleData={handleClearSampleData}
              onLoadSampleData={handleLoadSampleData}
              onClearAllData={handleClearAllData}
              scoreExplanationSlot={<ScoreExplanationCard defaultExpanded />}
              notificationPermission={notificationPermission}
              onRequestNotificationPermission={handleRequestNotificationPermission}
              onSendTestNotification={handleSendTestNotification}
              statusBanner={settingsBanner}
            />
          )}
        </div>
      </div>

      {/* Coach Drawer (rendered via portal inside CoachDrawer) */}
      <CoachDrawer
        isOpen={coachOpen}
        onClose={() => setCoachOpen(false)}
        messages={coachMessages}
        isLoading={coachLoading}
        isOnline={isOnline}
        hasApiKey={settings.geminiApiKey.trim().length > 0}
        modelName={settings.geminiModel}
        onSendMessage={handleSendCoachMessage}
        onConfirmAction={handleConfirmCoachAction}
        onDismissAction={handleDismissCoachAction}
        onClearHistory={handleClearCoachHistory}
      />
    </div>
  );
}

export default App;
