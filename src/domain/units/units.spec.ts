import {
  areUnitsCompatible,
  convertQuantity,
  getCompatibleMeasurementUnits,
  getMeasurementDimension,
  IncompatibleMeasurementUnitsError,
  InvalidDecimalValueError,
  isMeasurementUnit,
  normalizeDecimalString,
  UnsupportedMeasurementUnitError,
} from './units';

describe('measurement units', () => {
  it('recognizes only the supported units', () => {
    expect(isMeasurementUnit('kg')).toBe(true);
    expect(isMeasurementUnit('cm³')).toBe(true);
    expect(isMeasurementUnit('oz')).toBe(false);
  });

  it('normalizes decimal strings without losing precision', () => {
    expect(normalizeDecimalString('+00012.3400')).toBe('12.34');
    expect(normalizeDecimalString('-0.000')).toBe('0');
    expect(normalizeDecimalString('.125')).toBe('0.125');
  });

  it('converts mass units exactly for large and fractional values', () => {
    expect(convertQuantity('123456789012345678901234.56789', 'g', 'kg')).toBe(
      '123456789012345678901.23456789',
    );
    expect(convertQuantity('0.0001', 'kg', 'g')).toBe('0.1');
  });

  it('converts volume units and treats milliliters as cubic centimeters', () => {
    expect(convertQuantity('1.2345', 'L', 'mL')).toBe('1234.5');
    expect(convertQuantity('25.000', 'mL', 'cm³')).toBe('25');
    expect(convertQuantity('25', 'cm³', 'L')).toBe('0.025');
  });

  it('keeps negative values exact and canonicalizes zero', () => {
    expect(convertQuantity('-0.25', 'kg', 'g')).toBe('-250');
    expect(convertQuantity('-0', 'g', 'kg')).toBe('0');
  });

  it('rejects mass-to-volume conversions', () => {
    expect(() => convertQuantity('1', 'kg', 'L')).toThrow(
      IncompatibleMeasurementUnitsError,
    );
  });

  it('rejects unsupported units and malformed decimal strings', () => {
    expect(() => convertQuantity('1', 'oz', 'g')).toThrow(
      UnsupportedMeasurementUnitError,
    );
    expect(() => convertQuantity('1e3', 'g', 'kg')).toThrow(
      InvalidDecimalValueError,
    );
    expect(() => normalizeDecimalString('not-a-number')).toThrow(
      InvalidDecimalValueError,
    );
  });

  it('determines measurement dimensions and compatible units', () => {
    expect(getMeasurementDimension('kg')).toBe('mass');
    expect(getMeasurementDimension('cm³')).toBe('volume');
    expect(getCompatibleMeasurementUnits('g')).toEqual(['kg', 'g']);
    expect(getCompatibleMeasurementUnits('L')).toEqual(['L', 'mL', 'cm³']);
    expect(areUnitsCompatible('kg', 'g')).toBe(true);
    expect(areUnitsCompatible('L', 'cm³')).toBe(true);
    expect(areUnitsCompatible('kg', 'L')).toBe(false);
    expect(() => getCompatibleMeasurementUnits('oz')).toThrow(
      UnsupportedMeasurementUnitError,
    );
    expect(() => areUnitsCompatible('kg', 'oz')).toThrow(
      UnsupportedMeasurementUnitError,
    );
  });
});
