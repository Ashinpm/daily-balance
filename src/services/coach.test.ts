import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_GOALS, createEmptyDailyLog, type DailyLog } from '../types';
import {
  applyPendingAction,
  detectStrugglingSignal,
  generateFallbackReply,
  parseChatLogAction,
} from './coachFallback';
import { askCoach, buildCoachSystemPrompt, estimateFoodWithGemini } from './gemini';

describe('coachFallback', () => {
  it('parses expense phrases with smart category inference', () => {
    const lunch = parseChatLogAction('spent 250 on lunch', '2026-12-26');
    expect(lunch).not.toBeNull();
    expect(lunch?.type).toBe('money');
    expect(lunch?.status).toBe('pending');
    expect(lunch?.payload.expense?.[0]).toMatchObject({
      amount: 250,
      category: 'food',
      note: 'lunch',
    });
    expect(lunch?.summary).toBe('Expense ₹250 (food · lunch)');

    const auto = parseChatLogAction('paid ₹120 auto', '2026-12-26');
    expect(auto?.payload.expense?.[0]).toMatchObject({
      amount: 120,
      category: 'travel',
    });

    const groceries = parseChatLogAction('₹500 groceries', '2026-12-26');
    expect(groceries?.payload.expense?.[0]).toMatchObject({
      amount: 500,
      category: 'food',
    });
  });

  it('parses food phrases using offline estimator', () => {
    const meal = parseChatLogAction('ate 2 dosas, sambar, 1 tea', '2026-12-26');
    expect(meal?.type).toBe('food');
    expect(meal?.payload.food?.[0].calories).toBeGreaterThan(400);
    expect(meal?.payload.food?.[0].source).toBe('estimated');
  });

  it('parses gym workout, rest day, sleep, screen, work, and mind phrases', () => {
    const gym = parseChatLogAction('worked out 45 min strength', '2026-12-26');
    expect(gym?.payload.gym).toMatchObject({
      isRestDay: false,
      minutes: 45,
      workoutType: 'Strength',
    });

    const rest = parseChatLogAction('taking a rest day today', '2026-12-26');
    expect(rest?.payload.gym).toEqual({ isRestDay: true });

    const sleep = parseChatLogAction('slept at 23:30 woke at 07:00', '2026-12-26');
    expect(sleep?.payload.sleep).toMatchObject({
      bedtime: '23:30',
      wakeTime: '07:00',
    });

    const screen = parseChatLogAction('screen 4.5h social 1.5h', '2026-12-26');
    expect(screen?.payload.screenTime).toEqual({
      totalHours: 4.5,
      socialHours: 1.5,
    });

    const work = parseChatLogAction('worked 8.5 hours', '2026-12-26');
    expect(work?.payload.work).toEqual({ hours: 8.5 });

    const mind = parseChatLogAction('mood 4 stress 2 energy 3', '2026-12-26');
    expect(mind?.payload.mind).toEqual({ mood: 4, stress: 2, energy: 3 });
  });

  it('applies pending actions immutably with unique IDs', () => {
    const base = createEmptyDailyLog('2026-12-26');
    const action = parseChatLogAction('spent 250 on lunch', '2026-12-26')!;
    const next = applyPendingAction(base, action);

    expect(base.expenses).toHaveLength(0);
    expect(next.expenses).toHaveLength(1);
    expect(next.expenses[0].amount).toBe(250);
    expect(next.expenses[0].id).toMatch(/^exp_/);
  });

  it('generates warm offline replies and detects struggling signals', () => {
    const sampleDay: DailyLog = {
      ...createEmptyDailyLog('2026-12-25'),
      sleep: { bedtime: '01:00', wakeTime: '06:30', quality: 3 },
      work: { hours: 9.5 },
    };

    const morning = generateFallbackReply({
      userMessage: 'morning plan',
      kind: 'morning_plan',
      goals: DEFAULT_GOALS,
      logs: [sampleDay],
      todayKey: '2026-12-26',
    });
    expect(morning.kind).toBe('morning_plan');
    expect(morning.content.toLowerCase()).toContain('sleep');

    const evening = generateFallbackReply({
      userMessage: 'evening review',
      kind: 'evening_review',
      goals: DEFAULT_GOALS,
      logs: [sampleDay],
      todayKey: '2026-12-25',
    });
    expect(evening.kind).toBe('evening_review');
    expect(evening.content).toContain('/100');

    expect(detectStrugglingSignal('I feel completely overwhelmed and hopeless')).toBe(true);
    const support = generateFallbackReply({
      userMessage: 'I feel hopeless and burnt out',
      kind: 'chat',
      goals: DEFAULT_GOALS,
      logs: [],
      todayKey: '2026-12-26',
    });
    expect(support.content.toLowerCase()).toContain('not a doctor or therapist');
    expect(support.content).toContain('14416');
  });
});

describe('gemini service', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('includes safety rules and context in system prompt', () => {
    const prompt = buildCoachSystemPrompt(DEFAULT_GOALS, [], '2026-12-26');
    expect(prompt.toLowerCase()).toContain('not a doctor');
    expect(prompt.toLowerCase()).toContain('extreme dieting');
    expect(prompt).toContain('log_action');
  });

  it('sends API key via x-goog-api-key header (never URL) and parses log_action safely', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: 'Sure, let me log that for you.\n```log_action\n{"summary":"Expense ₹250 (food · lunch)","expense":[{"amount":250,"category":"food","note":"lunch"}]}\n```',
                },
              ],
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock;

    const result = await askCoach({
      userMessage: 'spent 250 on lunch',
      goals: DEFAULT_GOALS,
      logs: [],
      history: [],
      apiKey: 'secret-test-key-123',
      model: 'gemini-2.5-flash',
      todayKey: '2026-12-26',
    });

    expect(result.usedFallback).toBe(false);
    expect(result.content).not.toContain('log_action');
    expect(result.pendingAction?.payload.expense?.[0]).toMatchObject({
      amount: 250,
      category: 'food',
      note: 'lunch',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/models/gemini-2.5-flash:generateContent');
    expect(String(url)).not.toContain('secret-test-key-123');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('secret-test-key-123');
  });

  it('falls back gracefully when no API key or offline or API error', async () => {
    const noKey = await askCoach({
      userMessage: 'spent 100 on coffee',
      goals: DEFAULT_GOALS,
      logs: [],
      history: [],
      apiKey: '',
      model: 'gemini-2.5-flash',
      todayKey: '2026-12-26',
    });
    expect(noKey.usedFallback).toBe(true);
    expect(noKey.pendingAction?.payload.expense?.[0].amount).toBe(100);

    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    const offline = await askCoach({
      userMessage: 'hello',
      goals: DEFAULT_GOALS,
      logs: [],
      history: [],
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      todayKey: '2026-12-26',
    });
    expect(offline.usedFallback).toBe(true);
    expect(offline.fallbackReason).toBe('Offline');

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network down'));
    const errored = await askCoach({
      userMessage: 'hello',
      goals: DEFAULT_GOALS,
      logs: [],
      history: [],
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      todayKey: '2026-12-26',
    });
    expect(errored.usedFallback).toBe(true);
  });

  it('estimates food with Gemini using header auth and validates JSON numbers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '{"calories": 380, "protein": 18, "note": "Estimated paneer roll"}',
                },
              ],
            },
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock;

    const res = await estimateFoodWithGemini('paneer roll', 'my-key', 'gemini-2.5-flash');
    expect(res).toMatchObject({
      calories: 380,
      protein: 18,
      source: 'ai',
      note: 'Estimated paneer roll',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain('my-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('my-key');
  });
});
