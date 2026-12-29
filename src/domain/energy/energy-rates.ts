import { selectEffectiveEntry } from '../dates/effective-entry';
import type { EffectiveTimedEntry } from '../dates/effective-entry';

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

export type EffectiveRateCandidate = EffectiveTimedEntry;

export function selectEffectiveEnergyRate<T extends EffectiveRateCandidate>(
  rates: readonly T[],
  asOf: Date,
): T | null {
  return selectEffectiveEntry(rates, asOf);
}
