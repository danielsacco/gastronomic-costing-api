import { getEnergyUnit, selectEffectiveEnergyRate } from './energy-rates';

describe('energy rate domain helpers', () => {
  it('maps electricity to kWh and gas to m³', () => {
    expect(getEnergyUnit('ELECTRICITY')).toBe('kWh');
    expect(getEnergyUnit('GAS')).toBe('m³');
  });

  it('selects the latest rate effective at or before the estimate timestamp and ignores future rates', () => {
    const oldRate = {
      id: '11111111-1111-1111-1111-111111111111',
      effectiveAt: new Date('2026-12-01T00:00:00.000Z'),
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
    };
    const currentRate = {
      id: '22222222-2222-2222-2222-222222222222',
      effectiveAt: new Date('2026-12-10T00:00:00.000Z'),
      createdAt: new Date('2026-12-10T00:00:00.000Z'),
    };
    const futureRate = {
      id: '33333333-3333-3333-3333-333333333333',
      effectiveAt: new Date('2026-12-25T00:00:00.000Z'),
      createdAt: new Date('2026-12-15T00:00:00.000Z'),
    };

    expect(
      selectEffectiveEnergyRate(
        [oldRate, currentRate, futureRate],
        new Date('2026-12-20T12:00:00.000Z'),
      ),
    ).toBe(currentRate);

    expect(
      selectEffectiveEnergyRate(
        [oldRate, currentRate, futureRate],
        new Date('2026-12-10T00:00:00.000Z'),
      ),
    ).toBe(currentRate);

    expect(
      selectEffectiveEnergyRate(
        [oldRate, currentRate, futureRate],
        new Date('2026-11-30T23:59:59.000Z'),
      ),
    ).toBeNull();
  });

  it('breaks ties on identical effectiveAt using createdAt then id descending', () => {
    const firstCreated = {
      id: '11111111-1111-1111-1111-111111111111',
      effectiveAt: new Date('2026-12-10T00:00:00.000Z'),
      createdAt: new Date('2026-12-10T01:00:00.000Z'),
    };
    const secondCreated = {
      id: '22222222-2222-2222-2222-222222222222',
      effectiveAt: new Date('2026-12-10T00:00:00.000Z'),
      createdAt: new Date('2026-12-10T02:00:00.000Z'),
    };
    const sameCreatedHigherId = {
      id: '33333333-3333-3333-3333-333333333333',
      effectiveAt: new Date('2026-12-10T00:00:00.000Z'),
      createdAt: new Date('2026-12-10T02:00:00.000Z'),
    };

    expect(
      selectEffectiveEnergyRate(
        [secondCreated, firstCreated],
        new Date('2026-12-10T05:00:00.000Z'),
      ),
    ).toBe(secondCreated);

    expect(
      selectEffectiveEnergyRate(
        [secondCreated, sameCreatedHigherId],
        new Date('2026-12-10T05:00:00.000Z'),
      ),
    ).toBe(sameCreatedHigherId);
  });
});
