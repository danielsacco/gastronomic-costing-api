export const energyTypes = ['ELECTRICITY', 'GAS'] as const;

export type EnergyTypeValue = (typeof energyTypes)[number];
export type EnergyUnit = 'kWh' | 'm³';

const energyUnitByType: Record<EnergyTypeValue, EnergyUnit> = {
  ELECTRICITY: 'kWh',
  GAS: 'm³',
};

export function getEnergyUnit(energyType: EnergyTypeValue): EnergyUnit {
  return energyUnitByType[energyType];
}

export type EffectiveRateCandidate = {
  id: string;
  effectiveAt: Date;
  createdAt: Date;
};

export function selectEffectiveEnergyRate<T extends EffectiveRateCandidate>(
  rates: readonly T[],
  asOf: Date,
): T | null {
  const asOfTime = asOf.getTime();
  const eligible = rates.filter(
    (rate) => rate.effectiveAt.getTime() <= asOfTime,
  );

  if (eligible.length === 0) {
    return null;
  }

  let selected = eligible[0];
  for (let index = 1; index < eligible.length; index += 1) {
    const candidate = eligible[index];
    const effectiveDiff =
      candidate.effectiveAt.getTime() - selected.effectiveAt.getTime();
    if (effectiveDiff > 0) {
      selected = candidate;
      continue;
    }
    if (effectiveDiff < 0) {
      continue;
    }

    const createdDiff =
      candidate.createdAt.getTime() - selected.createdAt.getTime();
    if (createdDiff > 0) {
      selected = candidate;
      continue;
    }
    if (createdDiff === 0 && candidate.id > selected.id) {
      selected = candidate;
    }
  }

  return selected;
}
