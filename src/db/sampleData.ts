import type { DailyLog, DateKey, ExpenseItem, FoodItem } from '../types';
import { addDays, getTodayKey } from '../utils/dates';
import {
  clearAllDailyLogs,
  clearCoachMessages,
  getSettings,
  hasAnyDailyLogs,
  saveManyDailyLogs,
  saveSettings,
} from './storage';

type DayVibe = 'great' | 'good' | 'okay' | 'busy' | 'rest';

interface MealPreset {
  description: string;
  calories: number;
  protein: number;
}

const BREAKFASTS: MealPreset[] = [
  { description: '2 plain dosas with sambar', calories: 440, protein: 12 },
  { description: '3 idlis with sambar & chutney', calories: 365, protein: 11 },
  { description: 'Poha with peanuts and chai', calories: 325, protein: 8 },
  { description: 'Masala dosa and filter coffee', calories: 410, protein: 10 },
  { description: 'Oats with banana and almonds', calories: 425, protein: 13 },
  { description: '2 boiled eggs, toast & tea', calories: 305, protein: 17 },
  { description: 'Upma with coconut chutney & chai', calories: 370, protein: 8 },
];

const LUNCHES: MealPreset[] = [
  { description: 'Dal rice with curd and sabzi', calories: 585, protein: 20 },
  { description: '2 rotis, paneer curry & salad', calories: 575, protein: 28 },
  { description: 'Chicken biryani with raita', calories: 575, protein: 29 },
  { description: 'Curd rice with pickle & papad', calories: 390, protein: 10 },
  { description: 'Rajma rice and sliced cucumber', calories: 540, protein: 18 },
  { description: '2 chapatis, dal tadka & chicken', calories: 600, protein: 43 },
  { description: 'Chole with 2 rotis & buttermilk', calories: 485, protein: 18 },
];

const SNACKS: MealPreset[] = [
  { description: 'Evening masala chai & 2 biscuits', calories: 185, protein: 4 },
  { description: 'Banana & roasted almonds', calories: 205, protein: 5 },
  { description: 'Filter coffee and sprouts chaat', calories: 210, protein: 11 },
  { description: 'Samosa and cutting chai', calories: 325, protein: 6 },
  { description: 'Protein shake after workout', calories: 145, protein: 24 },
];

const DINNERS: MealPreset[] = [
  { description: '2 rotis, palak paneer & dal', calories: 625, protein: 33 },
  { description: '2 plain dosas with sambar', calories: 440, protein: 12 },
  { description: 'Dal khichdi with ghee & curd', calories: 410, protein: 15 },
  { description: 'Grilled chicken, 2 rotis & salad', calories: 550, protein: 38 },
  { description: 'Veg pulao with raita', calories: 405, protein: 12 },
  { description: '3 egg omelette with brown bread', calories: 390, protein: 24 },
];

const WORKOUT_TYPES = ['Push & Core', 'Legs & Mobility', 'Upper Body', 'Easy Run', 'Full Body', 'Pull & Cardio'];

const EXPENSE_PRESETS: Array<{ category: ExpenseItem['category']; note: string; amount: number }> = [
  { category: 'food', note: 'Morning chai & idli', amount: 85 },
  { category: 'food', note: 'Office lunch thali', amount: 180 },
  { category: 'food', note: 'Fruits & curd', amount: 140 },
  { category: 'food', note: 'Evening filter coffee', amount: 60 },
  { category: 'food', note: 'Dinner takeaway', amount: 290 },
  { category: 'travel', note: 'Metro card / auto', amount: 110 },
  { category: 'travel', note: 'Cab home', amount: 240 },
  { category: 'travel', note: 'Petrol refill', amount: 450 },
  { category: 'bills', note: 'Mobile recharge', amount: 299 },
  { category: 'bills', note: 'Electricity share', amount: 650 },
  { category: 'shopping', note: 'Protein oats pack', amount: 340 },
  { category: 'shopping', note: 'Daily essentials', amount: 220 },
  { category: 'other', note: 'Haircut', amount: 180 },
];

const NOTES_BY_VIBE: Record<DayVibe, string[]> = {
  great: ['Slept deeply, good focus block before lunch.', 'Energized after workout and kept phone away early.'],
  good: ['Steady day. Got outside for a quick walk.', 'Decent rhythm overall, wrapped work near target.'],
  okay: ['A bit distracted mid-afternoon, recovered by evening.', 'Slightly rushed morning, okay energy.'],
  busy: ['Back-to-back calls and late screen time.', 'Heavy workload today — need an earlier bedtime.'],
  rest: ['Slow recovery day, light stretching only.', 'Recharged with family time and home food.'],
};

const VIBE_PATTERN: DayVibe[] = [
  'good', 'great', 'okay', 'busy', 'good', 'rest', 'great',
  'good', 'busy', 'okay', 'great', 'good', 'rest', 'okay',
  'good', 'great', 'busy', 'good', 'okay', 'great', 'good',
];

function makeFood(date: DateKey, slot: string, preset: MealPreset, hour: string): FoodItem {
  return {
    id: `sample-food-${date}-${slot}`,
    description: preset.description,
    calories: preset.calories,
    protein: preset.protein,
    source: slot === 'snack' ? 'manual' : 'estimated',
    createdAt: `${date}T${hour}:00.000Z`,
  };
}

/**
 * Generates 21 deterministic, realistic DailyLog entries ending on `endDate` (default: today).
 * Mixes great, good, okay, busy, and rest days with Indian meal & ₹ expense examples.
 */
export function generateSampleLogs(endDate: DateKey = getTodayKey()): DailyLog[] {
  const logs: DailyLog[] = [];

  for (let i = 0; i < 21; i++) {
    const offset = i - 20; // -20 .. 0
    const date = addDays(endDate, offset);
    const vibe = VIBE_PATTERN[i] ?? 'good';
    const isToday = i === 20;

    const food: FoodItem[] = [
      makeFood(date, 'b', BREAKFASTS[i % BREAKFASTS.length], '08:30'),
      makeFood(date, 'l', LUNCHES[(i * 2) % LUNCHES.length], '13:15'),
      makeFood(date, 's', SNACKS[i % SNACKS.length], '17:00'),
    ];
    // Keep dinner off on the final "today" entry only? Actually include it so today looks rich right away.
    food.push(makeFood(date, 'd', DINNERS[(i * 3) % DINNERS.length], '20:30'));

    const sleepConfigs: Record<DayVibe, { bed: string; wake: string; quality: number }> = {
      great: { bed: '22:45', wake: '06:30', quality: 5 },
      good: { bed: '23:10', wake: '06:45', quality: 4 },
      okay: { bed: '23:45', wake: '07:00', quality: 3 },
      busy: { bed: '00:40', wake: '06:45', quality: 2 },
      rest: { bed: '23:30', wake: '07:45', quality: 4 },
    };
    const sc = sleepConfigs[vibe];

    const screenConfigs: Record<DayVibe, { total: number; social: number }> = {
      great: { total: 2.8, social: 0.5 },
      good: { total: 3.6, social: 0.8 },
      okay: { total: 4.6, social: 1.4 },
      busy: { total: 5.9, social: 1.9 },
      rest: { total: 3.9, social: 1.1 },
    };
    const scr = screenConfigs[vibe];

    const isRestDay = vibe === 'rest' || (vibe === 'busy' && i % 2 === 0);
    const gymMinutes = isRestDay ? 0 : vibe === 'great' ? 60 : vibe === 'good' ? 45 : 35;

    const expenses: ExpenseItem[] = [];
    const e1 = EXPENSE_PRESETS[i % 5];
    expenses.push({
      id: `sample-exp-${date}-1`,
      amount: e1.amount,
      category: e1.category,
      note: e1.note,
      createdAt: `${date}T09:15:00.000Z`,
    });
    const e2 = EXPENSE_PRESETS[5 + (i % 4)];
    expenses.push({
      id: `sample-exp-${date}-2`,
      amount: e2.amount,
      category: e2.category,
      note: e2.note,
      createdAt: `${date}T14:20:00.000Z`,
    });
    if (vibe === 'busy' || i % 4 === 0) {
      const e3 = EXPENSE_PRESETS[(i + 9) % EXPENSE_PRESETS.length];
      expenses.push({
        id: `sample-exp-${date}-3`,
        amount: e3.amount,
        category: e3.category,
        note: e3.note,
        createdAt: `${date}T19:40:00.000Z`,
      });
    }

    const mindConfigs: Record<DayVibe, { mood: number; stress: number; energy: number }> = {
      great: { mood: 5, stress: 1, energy: 5 },
      good: { mood: 4, stress: 2, energy: 4 },
      okay: { mood: 3, stress: 3, energy: 3 },
      busy: { mood: 2, stress: 4, energy: 2 },
      rest: { mood: 4, stress: 1, energy: 4 },
    };
    const mc = mindConfigs[vibe];
    const workHours: Record<DayVibe, number> = {
      great: 7.5,
      good: 8,
      okay: 8.5,
      busy: 10.5,
      rest: 1.5,
    };

    const notePool = NOTES_BY_VIBE[vibe];
    logs.push({
      date,
      food,
      screenTime: {
        totalHours: isToday ? 3.2 : scr.total,
        socialHours: isToday ? 0.6 : scr.social,
      },
      sleep: {
        bedtime: sc.bed,
        wakeTime: sc.wake,
        quality: sc.quality,
      },
      gym: {
        isRestDay,
        minutes: isRestDay ? null : gymMinutes,
        workoutType: isRestDay ? '' : WORKOUT_TYPES[i % WORKOUT_TYPES.length],
      },
      expenses,
      mind: {
        mood: mc.mood,
        stress: mc.stress,
        energy: mc.energy,
        note: notePool[i % notePool.length],
      },
      work: {
        hours: isToday ? 6.5 : workHours[vibe],
      },
      updatedAt: `${date}T21:00:00.000Z`,
    });
  }

  return logs;
}

/**
 * Seeds sample data ONLY if no daily logs exist yet.
 * Returns true if sample data was seeded.
 */
export async function seedSampleDataIfEmpty(endDate: DateKey = getTodayKey()): Promise<boolean> {
  const hasLogs = await hasAnyDailyLogs();
  if (hasLogs) return false;

  const logs = generateSampleLogs(endDate);
  await saveManyDailyLogs(logs);
  const current = await getSettings();
  await saveSettings({ ...current, sampleDataActive: true });
  return true;
}

/**
 * Clears all sample daily logs & sample coach messages while preserving
 * the user's API key, model, theme, goals, and reminder preferences.
 */
export async function clearSampleData(): Promise<void> {
  const current = await getSettings();
  await Promise.all([clearAllDailyLogs(), clearCoachMessages()]);
  await saveSettings({
    ...current,
    sampleDataActive: false,
  });
}
