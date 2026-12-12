import { DecimalValue } from '../decimal/decimal-value';

export { InvalidDecimalValueError } from '../decimal/decimal-value';

export const measurementUnits = ['kg', 'g', 'L', 'mL', 'cm³'] as const;

export type MeasurementUnit = (typeof measurementUnits)[number];
export type MeasurementDimension = 'mass' | 'volume';

type UnitDefinition = {
  dimension: MeasurementDimension;
  decimalPlacesToBase: number;
};

const unitDefinitions: Record<MeasurementUnit, UnitDefinition> = {
  kg: { dimension: 'mass', decimalPlacesToBase: 3 },
  g: { dimension: 'mass', decimalPlacesToBase: 0 },
  L: { dimension: 'volume', decimalPlacesToBase: 3 },
  mL: { dimension: 'volume', decimalPlacesToBase: 0 },
  'cm³': { dimension: 'volume', decimalPlacesToBase: 0 },
};

export class UnsupportedMeasurementUnitError extends Error {
  constructor() {
    super('Measurement unit is not supported');
    this.name = UnsupportedMeasurementUnitError.name;
  }
}

export class IncompatibleMeasurementUnitsError extends Error {
  constructor() {
    super('Mass and volume units cannot be converted into each other');
    this.name = IncompatibleMeasurementUnitsError.name;
  }
}

export function isMeasurementUnit(value: unknown): value is MeasurementUnit {
  return typeof value === 'string' && Object.hasOwn(unitDefinitions, value);
}

export function getMeasurementDimension(unit: string): MeasurementDimension {
  if (!isMeasurementUnit(unit)) {
    throw new UnsupportedMeasurementUnitError();
  }

  return unitDefinitions[unit].dimension;
}

export function getCompatibleMeasurementUnits(unit: string): MeasurementUnit[] {
  const dimension = getMeasurementDimension(unit);

  return measurementUnits.filter(
    (candidate) => unitDefinitions[candidate].dimension === dimension,
  );
}

export function areUnitsCompatible(
  firstUnit: string,
  secondUnit: string,
): boolean {
  return (
    getMeasurementDimension(firstUnit) === getMeasurementDimension(secondUnit)
  );
}

export function normalizeDecimalString(value: string): string {
  return DecimalValue.fromString(value).toString();
}

export function convertQuantity(
  value: string,
  fromUnit: string,
  toUnit: string,
): string {
  if (!isMeasurementUnit(fromUnit) || !isMeasurementUnit(toUnit)) {
    throw new UnsupportedMeasurementUnitError();
  }

  const source = unitDefinitions[fromUnit];
  const target = unitDefinitions[toUnit];

  if (source.dimension !== target.dimension) {
    throw new IncompatibleMeasurementUnitsError();
  }

  const decimalValue = DecimalValue.fromString(value);
  const decimalPlaces = source.decimalPlacesToBase - target.decimalPlacesToBase;

  if (decimalPlaces === 0) {
    return decimalValue.toString();
  }

  return decimalValue.shift(decimalPlaces).toString();
}
