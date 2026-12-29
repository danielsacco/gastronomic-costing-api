import { selectEffectiveEntry } from './effective-entry';

describe('selectEffectiveEntry', () => {
  it('returns null when no entries exist at or before asOf', () => {
    const futureEntry = {
      id: '11111111-1111-1111-1111-111111111111',
      effectiveAt: new Date('2026-12-30T00:00:00.000Z'),
      createdAt: new Date('2026-12-20T00:00:00.000Z'),
    };

    expect(
      selectEffectiveEntry([futureEntry], new Date('2026-12-29T00:00:00.000Z')),
    ).toBeNull();
  });

  it('prefers newer effectiveAt, then newer createdAt, then higher id', () => {
    const base = new Date('2026-12-10T00:00:00.000Z');
    const a = { id: '0001', effectiveAt: base, createdAt: base };
    const b = {
      id: '0002',
      effectiveAt: base,
      createdAt: new Date('2026-12-10T01:00:00.000Z'),
    };
    const c = {
      id: '0003',
      effectiveAt: base,
      createdAt: new Date('2026-12-10T01:00:00.000Z'),
    };
    const d = {
      id: '0000',
      effectiveAt: new Date('2026-12-11T00:00:00.000Z'),
      createdAt: base,
    };

    expect(
      selectEffectiveEntry([c, a, b], new Date('2026-12-15T00:00:00.000Z')),
    ).toBe(c);
    expect(
      selectEffectiveEntry([a, d, c], new Date('2026-12-15T00:00:00.000Z')),
    ).toBe(d);
  });
});
