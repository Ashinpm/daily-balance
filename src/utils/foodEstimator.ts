import type { FoodSource } from '../types';

export interface FoodEstimateResult {
  description: string;
  calories: number;
  protein: number;
  source: FoodSource;
  matchedItems: string[];
  confidence: 'high' | 'medium' | 'low';
  note: string;
}

interface FoodEntry {
  name: string;
  aliases: string[];
  calories: number;
  protein: number;
}

/**
 * Honest offline heuristic database for common Indian & everyday foods.
 * Values are approximate typical single-serving/piece estimates and are
 * always meant to be editable by the user or refined by Gemini in Stage 3.
 */
const FOOD_TABLE: FoodEntry[] = [
  // South Indian
  { name: 'masala dosa', aliases: ['masala dosa', 'masala dosai'], calories: 320, protein: 7 },
  { name: 'rava dosa', aliases: ['rava dosa', 'rava dosai'], calories: 250, protein: 5 },
  { name: 'plain dosa', aliases: ['dosa', 'dosai', 'plain dosa', 'set dosa'], calories: 165, protein: 4 },
  { name: 'idli', aliases: ['idli', 'idly', 'idlis'], calories: 60, protein: 2 },
  { name: 'sambar', aliases: ['sambar', 'sambhar'], calories: 110, protein: 4 },
  { name: 'coconut chutney', aliases: ['coconut chutney', 'chutney'], calories: 75, protein: 1 },
  { name: 'medu vada', aliases: ['medu vada', 'vada', 'wada', 'vadai'], calories: 150, protein: 4 },
  { name: 'uttapam', aliases: ['uttapam', 'uthappam'], calories: 210, protein: 5 },
  { name: 'pongal', aliases: ['pongal', 'ven pongal'], calories: 260, protein: 7 },
  { name: 'upma', aliases: ['upma', 'uppuma'], calories: 220, protein: 5 },
  { name: 'appam', aliases: ['appam', 'aappam'], calories: 120, protein: 2 },
  { name: 'pesarattu', aliases: ['pesarattu'], calories: 180, protein: 8 },
  { name: 'curd rice', aliases: ['curd rice', 'thayir sadam', 'dahi chawal'], calories: 280, protein: 8 },
  { name: 'lemon rice', aliases: ['lemon rice', 'chitranna'], calories: 270, protein: 5 },

  // North Indian & Staples
  { name: 'aloo paratha', aliases: ['aloo paratha', 'alu paratha'], calories: 290, protein: 6 },
  { name: 'paneer paratha', aliases: ['paneer paratha'], calories: 330, protein: 12 },
  { name: 'paratha', aliases: ['paratha', 'parotta', 'porotta', 'malabar parotta'], calories: 250, protein: 5 },
  { name: 'roti', aliases: ['roti', 'rotis', 'chapati', 'chappati', 'chapathi', 'phulka'], calories: 100, protein: 3 },
  { name: 'naan', aliases: ['naan', 'butter naan', 'garlic naan'], calories: 260, protein: 7 },
  { name: 'puri', aliases: ['puri', 'poori'], calories: 120, protein: 2 },
  { name: 'chole', aliases: ['chole', 'chana masala', 'channa'], calories: 240, protein: 10 },
  { name: 'rajma', aliases: ['rajma', 'kidney beans'], calories: 230, protein: 11 },
  { name: 'dal rice', aliases: ['dal rice', 'dal chawal'], calories: 340, protein: 11 },
  { name: 'dal', aliases: ['dal', 'daal', 'dhal', 'tadka dal', 'sambhar dal', 'lentils'], calories: 160, protein: 9 },
  { name: 'khichdi', aliases: ['khichdi', 'khichri'], calories: 280, protein: 9 },
  { name: 'poha', aliases: ['poha', 'avalakki'], calories: 250, protein: 5 },
  { name: 'paneer', aliases: ['paneer', 'paneer bhurji', 'palak paneer', 'shahi paneer', 'kadai paneer', 'paneer tikka'], calories: 265, protein: 18 },
  { name: 'chicken biryani', aliases: ['chicken biryani', 'biriyani chicken'], calories: 480, protein: 24 },
  { name: 'veg biryani', aliases: ['veg biryani', 'vegetable biryani', 'paneer biryani'], calories: 380, protein: 9 },
  { name: 'biryani', aliases: ['biryani', 'biriyani'], calories: 450, protein: 18 },
  { name: 'pulao', aliases: ['pulao', 'pulav'], calories: 310, protein: 7 },
  { name: 'fried rice', aliases: ['fried rice'], calories: 360, protein: 8 },
  { name: 'rice', aliases: ['rice', 'steamed rice', 'white rice', 'brown rice', 'chawal', 'jeera rice'], calories: 205, protein: 4 },
  { name: 'curd', aliases: ['curd', 'dahi', 'yogurt', 'yoghurt', 'raita'], calories: 95, protein: 5 },
  { name: 'sabzi', aliases: ['sabzi', 'subzi', 'veg curry', 'mixed veg', 'bhindi', 'aloo gobi'], calories: 150, protein: 4 },

  // Protein & Everyday
  { name: 'egg', aliases: ['egg', 'eggs', 'boiled egg', 'boiled eggs', 'anda'], calories: 75, protein: 6 },
  { name: 'omelette', aliases: ['omelette', 'omelet', 'omlette'], calories: 155, protein: 12 },
  { name: 'chicken', aliases: ['chicken', 'grilled chicken', 'chicken curry', 'chicken breast', 'tandoori chicken'], calories: 240, protein: 28 },
  { name: 'fish', aliases: ['fish', 'fish curry', 'grilled fish'], calories: 210, protein: 24 },
  { name: 'whey protein', aliases: ['protein shake', 'whey', 'whey protein', 'scoop protein'], calories: 125, protein: 24 },
  { name: 'sprouts', aliases: ['sprouts', 'moong sprouts'], calories: 120, protein: 8 },
  { name: 'tofu', aliases: ['tofu'], calories: 145, protein: 15 },
  { name: 'sattu', aliases: ['sattu'], calories: 180, protein: 10 },
  { name: 'peanut butter', aliases: ['peanut butter'], calories: 190, protein: 7 },
  { name: 'almonds', aliases: ['almond', 'almonds', 'badam'], calories: 100, protein: 4 },

  // Breakfast, Snacks, Drinks
  { name: 'oats', aliases: ['oats', 'oatmeal', 'masala oats'], calories: 220, protein: 8 },
  { name: 'sandwich', aliases: ['sandwich', 'veg sandwich', 'cheese sandwich', 'grilled sandwich'], calories: 290, protein: 9 },
  { name: 'bread', aliases: ['bread', 'toast', 'slice bread', 'brown bread'], calories: 80, protein: 3 },
  { name: 'maggie', aliases: ['maggi', 'maggie', 'noodles', 'instant noodles'], calories: 320, protein: 7 },
  { name: 'samosa', aliases: ['samosa', 'samosas'], calories: 250, protein: 4 },
  { name: 'pakora', aliases: ['pakora', 'pakoda', 'bhajji', 'bajji'], calories: 180, protein: 4 },
  { name: 'burger', aliases: ['burger'], calories: 380, protein: 14 },
  { name: 'pizza', aliases: ['pizza', 'pizza slice'], calories: 270, protein: 11 },
  { name: 'salad', aliases: ['salad'], calories: 110, protein: 4 },
  { name: 'banana', aliases: ['banana', 'bananas'], calories: 105, protein: 1 },
  { name: 'apple', aliases: ['apple', 'apples'], calories: 95, protein: 0 },
  { name: 'mango', aliases: ['mango', 'mangoes'], calories: 135, protein: 1 },
  { name: 'milk', aliases: ['milk', 'doodh', 'glass of milk'], calories: 150, protein: 8 },
  { name: 'buttermilk', aliases: ['buttermilk', 'chaas', 'neer mor'], calories: 45, protein: 2 },
  { name: 'lassi', aliases: ['lassi'], calories: 190, protein: 6 },
  { name: 'cold coffee', aliases: ['cold coffee', 'iced coffee'], calories: 180, protein: 5 },
  { name: 'black coffee', aliases: ['black coffee', 'americano', 'espresso'], calories: 10, protein: 0 },
  { name: 'coffee', aliases: ['coffee', 'filter coffee', 'cappuccino', 'latte'], calories: 90, protein: 3 },
  { name: 'green tea', aliases: ['green tea', 'black tea'], calories: 5, protein: 0 },
  { name: 'chai', aliases: ['chai', 'tea', 'masala chai', 'milk tea', 'cutting chai'], calories: 75, protein: 2 },
  { name: 'biscuit', aliases: ['biscuit', 'biscuits', 'cookie', 'cookies'], calories: 55, protein: 1 },
];

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitSegments(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/\s*\+\s*/g, ',')
    .replace(/\b(and|with|plus|&)\b/g, ',')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractQuantity(segment: string, alias: string): number {
  const escaped = escapeRegex(alias);
  // Look for number directly before alias (e.g., "2 idlis", "1.5 bowls dal")
  const direct = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:x\\s*)?(?:bowls?|cups?|plates?|pieces?|slices?|glasses?|scoops?|small|medium|large|plain|hot|cold|boiled)?\\s*${escaped}(?:es|s)?\\b`, 'i');
  const dm = direct.exec(segment);
  if (dm) {
    const val = Number(dm[1]);
    if (Number.isFinite(val) && val > 0 && val <= 20) return val;
  }

  // Word number before alias (e.g., "two dosas", "half rice")
  const words = Object.keys(NUMBER_WORDS).join('|');
  const wordMatch = new RegExp(`\\b(${words})\\s+(?:bowls?|cups?|plates?|pieces?|slices?|glasses?|scoops?)?\\s*${escaped}(?:es|s)?\\b`, 'i').exec(segment);
  if (wordMatch) {
    return NUMBER_WORDS[wordMatch[1].toLowerCase()] ?? 1;
  }

  // Fallback: leading number in the segment (e.g. "2 boiled eggs")
  const leading = /^(\d+(?:\.\d+)?)\b/.exec(segment);
  if (leading) {
    const val = Number(leading[1]);
    if (Number.isFinite(val) && val > 0 && val <= 20) return val;
  }

  // Modifier hints
  if (/\bhalf\b/.test(segment)) return 0.5;
  if (/\blarge\b|\bbig\b|\bdouble\b/.test(segment)) return 1.4;
  if (/\bsmall\b|\bmini\b|\blight\b/.test(segment)) return 0.75;
  return 1;
}

/**
 * Estimates calories and protein offline from a plain-text meal description.
 * Handles multi-item phrases like "2 dosas with sambar and chai".
 * Always returns editable numbers with an honest source & confidence label.
 */
export function estimateFoodOffline(rawInput: string): FoodEstimateResult {
  const description = rawInput.trim();
  if (!description) {
    return {
      description: '',
      calories: 0,
      protein: 0,
      source: 'estimated',
      matchedItems: [],
      confidence: 'low',
      note: 'Enter a meal description to estimate calories and protein.',
    };
  }

  const segments = splitSegments(description);
  let totalCalories = 0;
  let totalProtein = 0;
  const matchedItems: string[] = [];

  for (const segment of segments) {
    // Work on a mutable string so longer specific matches (e.g. "masala dosa")
    // consume text before generic ones (e.g. "dosa").
    let remaining = ` ${segment} `;
    const allAliases = FOOD_TABLE.flatMap((entry) =>
      entry.aliases.map((alias) => ({ entry, alias }))
    ).sort((a, b) => b.alias.length - a.alias.length);

    let segmentMatched = false;
    for (const { entry, alias } of allAliases) {
      const re = new RegExp(`(^|[^a-z])${escapeRegex(alias)}(?:es|s)?([^a-z]|$)`, 'i');
      if (!re.test(remaining)) continue;

      const qty = extractQuantity(segment, alias);
      totalCalories += entry.calories * qty;
      totalProtein += entry.protein * qty;
      matchedItems.push(qty === 1 ? entry.name : `${qty} × ${entry.name}`);
      remaining = remaining.replace(re, ' ');
      segmentMatched = true;
    }

    if (!segmentMatched && segments.length > 1) {
      // Unknown item alongside known items: keep neutral modest note without over-guessing.
      continue;
    }
  }

  if (matchedItems.length === 0) {
    // Gentle fallback estimate so quick-add still works offline and prompts editing.
    const wordCount = description.split(/\s+/).length;
    const calories = wordCount <= 2 ? 220 : Math.min(600, 220 + wordCount * 35);
    const protein = wordCount <= 2 ? 7 : Math.min(20, 7 + wordCount * 2);
    return {
      description,
      calories: Math.round(calories / 5) * 5,
      protein: Math.round(protein),
      source: 'estimated',
      matchedItems: [],
      confidence: 'low',
      note: 'Rough offline guess — no exact match found. Adjust if needed.',
    };
  }

  const hasUnknownSegment = segments.length > matchedItems.length;
  return {
    description,
    calories: Math.round(totalCalories / 5) * 5,
    protein: Math.round(totalProtein),
    source: 'estimated',
    matchedItems,
    confidence: hasUnknownSegment ? 'medium' : 'high',
    note: hasUnknownSegment
      ? `Estimated from: ${matchedItems.join(', ')}. Some items were not matched — review before saving.`
      : `Offline estimate from: ${matchedItems.join(', ')}. You can edit anytime.`,
  };
}
