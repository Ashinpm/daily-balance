import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllData,
  exportDataJSON,
  getAllDailyLogs,
  getCoachMessages,
  getDailyLog,
  getSettings,
  importDataJSON,
  resetDBConnection,
  saveCoachMessage,
  saveDailyLog,
  saveSettings,
} from './storage';
import { clearSampleData, generateSampleLogs, seedSampleDataIfEmpty } from './sampleData';
import { DEFAULT_SETTINGS, createEmptyDailyLog } from '../types';

describe('storage & sample data', () => {
  beforeEach(async () => {
    await clearAllData();
    await resetDBConnection();
    localStorage.clear();
  });

  it('saves, reads, and lists daily logs roundtrip', async () => {
    const log = createEmptyDailyLog('2026-04-10');
    log.food.push({
      id: 'f1',
      description: '2 idlis & sambar',
      calories: 230,
      protein: 8,
      source: 'estimated',
      createdAt: '2026-04-10T08:00:00.000Z',
    });
    log.work.hours = 7.5;
    await saveDailyLog(log);

    const fetched = await getDailyLog('2026-04-10');
    expect(fetched).toBeDefined();
    expect(fetched?.food).toHaveLength(1);
    expect(fetched?.food[0].description).toBe('2 idlis & sambar');
    expect(fetched?.work.hours).toBe(7.5);
  });

  it('persists settings and syncs theme, accent color, and ambient effects to localStorage', async () => {
    await saveSettings({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      accentColor: 'violet',
      ambientEffects: false,
      geminiApiKey: 'test-secret-key',
      goals: { ...DEFAULT_SETTINGS.goals, calorieTarget: 2200 },
      reminders: { ...DEFAULT_SETTINGS.reminders, breakIntervalMinutes: 0 },
    });

    const loaded = await getSettings();
    expect(loaded.theme).toBe('light');
    expect(loaded.accentColor).toBe('violet');
    expect(loaded.ambientEffects).toBe(false);
    expect(loaded.geminiApiKey).toBe('test-secret-key');
    expect(loaded.goals.calorieTarget).toBe(2200);
    expect(loaded.reminders.breakIntervalMinutes).toBe(0);
    expect(localStorage.getItem('daily-balance:theme')).toBe('light');
    expect(localStorage.getItem('daily-balance:accent')).toBe('violet');
    expect(localStorage.getItem('daily-balance:ambient')).toBe('off');
  });

  it('defaults accentColor and ambientEffects safely when importing legacy backups', async () => {
    const legacy = JSON.stringify({
      schemaVersion: 1,
      settings: { theme: 'amoled', geminiModel: 'gemini-2.5-flash' },
      dailyLogs: [],
    });
    await importDataJSON(legacy);
    const loaded = await getSettings();
    expect(loaded.accentColor).toBe('teal');
    expect(loaded.ambientEffects).toBe(true);
  });

  it('excludes geminiApiKey by default on export and includes only when opted in', async () => {
    await saveSettings({
      ...DEFAULT_SETTINGS,
      geminiApiKey: 'super-secret-123',
      theme: 'amoled',
    });
    const log = createEmptyDailyLog('2026-04-12');
    log.expenses.push({
      id: 'e1',
      amount: 120,
      category: 'food',
      note: 'Lunch',
      createdAt: '2026-04-12T13:00:00.000Z',
    });
    await saveDailyLog(log);
    await saveCoachMessage({
      id: 'm1',
      role: 'assistant',
      content: 'Steady progress today.',
      createdAt: '2026-04-12T20:00:00.000Z',
      kind: 'evening_review',
    });

    const safeExport = await exportDataJSON();
    expect(safeExport).not.toContain('super-secret-123');
    const safeObj = JSON.parse(safeExport);
    expect(safeObj.includesApiKey).toBe(false);
    expect(safeObj.settings.geminiApiKey).toBeUndefined();

    const optInExport = await exportDataJSON({ includeApiKey: true });
    expect(optInExport).toContain('super-secret-123');
    const optInObj = JSON.parse(optInExport);
    expect(optInObj.includesApiKey).toBe(true);
    expect(optInObj.settings.geminiApiKey).toBe('super-secret-123');
  });

  it('validates and imports backup JSON while preserving existing API key when omitted', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, geminiApiKey: 'existing-key' });
    const log = createEmptyDailyLog('2026-04-14');
    log.mind = { mood: 4, stress: 2, energy: 4, note: 'Good morning walk' };
    await saveDailyLog(log);

    const backup = await exportDataJSON(); // omits API key
    await clearAllData();
    await saveSettings({ ...DEFAULT_SETTINGS, geminiApiKey: 'keep-my-key' });

    const result = await importDataJSON(backup);
    expect(result.logsImported).toBe(1);
    expect(result.apiKeyIncluded).toBe(false);
    expect((await getDailyLog('2026-04-14'))?.mind.note).toBe('Good morning walk');
    expect((await getSettings()).geminiApiKey).toBe('keep-my-key');
  });

  it('rejects malformed backup JSON safely', async () => {
    await expect(importDataJSON('{not valid')).rejects.toThrow(/Invalid JSON/);
    await expect(importDataJSON('{"dailyLogs": []}')).rejects.toThrow(/schemaVersion/);
    await expect(importDataJSON('{"schemaVersion": 1, "dailyLogs": "bad"}')).rejects.toThrow(/dailyLogs/);
  });

  it('seeds 21 realistic sample days ending on today and clears them preserving user settings', async () => {
    const generated = generateSampleLogs('2026-04-21');
    expect(generated).toHaveLength(21);
    expect(generated[0].date).toBe('2026-04-01');
    expect(generated[20].date).toBe('2026-04-21');

    const seeded = await seedSampleDataIfEmpty('2026-04-21');
    expect(seeded).toBe(true);
    expect((await getAllDailyLogs())).toHaveLength(21);
    expect((await getSettings()).sampleDataActive).toBe(true);

    // Calling again should be a no-op
    expect(await seedSampleDataIfEmpty('2026-04-21')).toBe(false);

    // User configures theme, goals, and API key
    await saveSettings({
      ...(await getSettings()),
      theme: 'light',
      geminiApiKey: 'user-api-key',
      goals: { ...DEFAULT_SETTINGS.goals, dailyBudget: 900 },
    });

    await saveCoachMessage({
      id: 'sample-msg',
      role: 'assistant',
      content: 'Hi',
      createdAt: '2026-04-21T10:00:00.000Z',
    });

    await clearSampleData();
    expect(await getAllDailyLogs()).toHaveLength(0);
    expect(await getCoachMessages()).toHaveLength(0);
    const after = await getSettings();
    expect(after.sampleDataActive).toBe(false);
    expect(after.theme).toBe('light');
    expect(after.geminiApiKey).toBe('user-api-key');
    expect(after.goals.dailyBudget).toBe(900);
  });
});
