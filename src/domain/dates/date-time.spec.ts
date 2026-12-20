import {
  defaultBusinessTimeZone,
  InvalidDateTimeError,
  InvalidTimeZoneError,
  isValidIanaTimeZone,
  resolveEffectiveDateTime,
} from './date-time';

describe('date-time and time zone domain helpers', () => {
  it('validates IANA time zone identifiers and rejects abbreviations', () => {
    expect(isValidIanaTimeZone(defaultBusinessTimeZone)).toBe(true);
    expect(isValidIanaTimeZone('Europe/Madrid')).toBe(true);
    expect(isValidIanaTimeZone('UTC')).toBe(true);
    expect(isValidIanaTimeZone('EST')).toBe(false);
    expect(isValidIanaTimeZone('Invalid/Zone')).toBe(false);
    expect(isValidIanaTimeZone('')).toBe(false);
    expect(isValidIanaTimeZone(42)).toBe(false);
  });

  it('defaults omitted effective timestamps to the provided instant', () => {
    const now = new Date('2026-12-20T15:00:00.000Z');
    expect(
      resolveEffectiveDateTime(undefined, defaultBusinessTimeZone, now),
    ).toBe(now);
  });

  it('parses offset-aware ISO timestamps directly', () => {
    expect(
      resolveEffectiveDateTime(
        '2026-12-20T10:30:00-03:00',
        defaultBusinessTimeZone,
      ).toISOString(),
    ).toBe('2026-12-20T13:30:00.000Z');
  });

  it('evaluates wall-clock timestamps in the business time zone', () => {
    expect(
      resolveEffectiveDateTime(
        '2026-12-20T10:30',
        'America/Argentina/Buenos_Aires',
      ).toISOString(),
    ).toBe('2026-12-20T13:30:00.000Z');

    // Winter (+01:00) vs summer (+02:00) in Europe/Madrid
    expect(
      resolveEffectiveDateTime(
        '2026-01-15T10:00:00',
        'Europe/Madrid',
      ).toISOString(),
    ).toBe('2026-01-15T09:00:00.000Z');
    expect(
      resolveEffectiveDateTime(
        '2026-07-15T10:00:00',
        'Europe/Madrid',
      ).toISOString(),
    ).toBe('2026-07-15T08:00:00.000Z');
  });

  it('rejects invalid time zones, malformed dates, and nonexistent DST wall times', () => {
    expect(() =>
      resolveEffectiveDateTime('2026-12-20T10:00:00Z', 'Invalid/Zone'),
    ).toThrow(InvalidTimeZoneError);
    expect(() =>
      resolveEffectiveDateTime('2026-02-30T10:00', defaultBusinessTimeZone),
    ).toThrow(InvalidDateTimeError);
    expect(() =>
      resolveEffectiveDateTime('not-a-date', defaultBusinessTimeZone),
    ).toThrow(InvalidDateTimeError);
    // 2026-03-29 02:30 does not exist in Europe/Madrid (spring forward at 02:00 -> 03:00)
    expect(() =>
      resolveEffectiveDateTime('2026-03-29T02:30', 'Europe/Madrid'),
    ).toThrow(InvalidDateTimeError);
  });
});
