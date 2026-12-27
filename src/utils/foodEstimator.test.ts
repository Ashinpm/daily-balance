import { describe, expect, it } from 'vitest';
import { estimateFoodOffline } from './foodEstimator';

describe('estimateFoodOffline', () => {
  it('estimates multi-item Indian meals accurately with quantities', () => {
    const res = estimateFoodOffline('2 dosas with sambar and chai');
    expect(res.source).toBe('estimated');
    expect(res.confidence).toBe('high');
    expect(res.calories).toBeGreaterThanOrEqual(480);
    expect(res.calories).toBeLessThanOrEqual(550);
    expect(res.protein).toBeGreaterThanOrEqual(12);
    expect(res.matchedItems.length).toBeGreaterThanOrEqual(3);
  });

  it('prefers specific multi-word dishes over generic substrings', () => {
    const masala = estimateFoodOffline('1 masala dosa');
    const plain = estimateFoodOffline('1 plain dosa');
    expect(masala.calories).toBeGreaterThan(plain.calories);
    expect(masala.matchedItems).toEqual(['masala dosa']);
  });

  it('handles word quantities like two eggs or three idlis', () => {
    const eggs = estimateFoodOffline('two boiled eggs');
    expect(eggs.calories).toBe(150);
    expect(eggs.protein).toBe(12);

    const idlis = estimateFoodOffline('3 idlis');
    expect(idlis.calories).toBe(180);
    expect(idlis.protein).toBe(6);
  });

  it('provides an honest low-confidence fallback for unknown foods', () => {
    const res = estimateFoodOffline('homemade mystery bowl');
    expect(res.source).toBe('estimated');
    expect(res.confidence).toBe('low');
    expect(res.calories).toBeGreaterThan(0);
    expect(res.protein).toBeGreaterThan(0);
    expect(res.matchedItems).toEqual([]);
  });

  it('returns zero for empty input', () => {
    const res = estimateFoodOffline('   ');
    expect(res.calories).toBe(0);
    expect(res.protein).toBe(0);
    expect(res.confidence).toBe('low');
  });
});
