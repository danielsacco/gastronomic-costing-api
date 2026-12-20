export const defaultBusinessTimeZone = 'America/Argentina/Buenos_Aires';

export const dateTimeWithTimezonePattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export const localDateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;

export class InvalidDateTimeError extends Error {
  constructor(message = 'Invalid date-time value') {
    super(message);
    this.name = InvalidDateTimeError.name;
  }
}

export class InvalidTimeZoneError extends Error {
  constructor() {
    super('Time zone must be a valid IANA time zone identifier');
    this.name = InvalidTimeZoneError.name;
  }
}

export function isValidIanaTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  const trimmed = value.trim();
  if (!trimmed || (trimmed !== 'UTC' && !trimmed.includes('/'))) {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

type DateTimeParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getZonedDateTimeParts(date: Date, timeZone: string): DateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const readPart = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((candidate) => candidate.type === type);
    return Number(part?.value ?? '0');
  };

  return {
    year: readPart('year'),
    month: readPart('month'),
    day: readPart('day'),
    hour: readPart('hour'),
    minute: readPart('minute'),
    second: readPart('second'),
  };
}

function partsToUtcMillis(parts: DateTimeParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    0,
  );
}

export function resolveEffectiveDateTime(
  value: string | undefined,
  timeZone: string,
  now: Date = new Date(),
): Date {
  if (!isValidIanaTimeZone(timeZone)) {
    throw new InvalidTimeZoneError();
  }

  if (value === undefined) {
    return now;
  }

  if (dateTimeWithTimezonePattern.test(value)) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new InvalidDateTimeError();
    }
    return parsed;
  }

  const match = localDateTimePattern.exec(value);
  if (!match) {
    throw new InvalidDateTimeError();
  }

  const target: DateTimeParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? '0'),
  };
  const millisecond = Number((match[7] ?? '0').padEnd(3, '0'));

  const targetUtcGuess = partsToUtcMillis(target);
  const checkCalendar = new Date(targetUtcGuess);
  if (
    checkCalendar.getUTCFullYear() !== target.year ||
    checkCalendar.getUTCMonth() + 1 !== target.month ||
    checkCalendar.getUTCDate() !== target.day ||
    checkCalendar.getUTCHours() !== target.hour ||
    checkCalendar.getUTCMinutes() !== target.minute ||
    checkCalendar.getUTCSeconds() !== target.second
  ) {
    throw new InvalidDateTimeError();
  }

  const firstOffset =
    partsToUtcMillis(getZonedDateTimeParts(checkCalendar, timeZone)) -
    targetUtcGuess;
  const firstCandidate = new Date(targetUtcGuess - firstOffset);
  const secondOffset =
    partsToUtcMillis(getZonedDateTimeParts(firstCandidate, timeZone)) -
    firstCandidate.getTime();
  const resolved = new Date(targetUtcGuess - secondOffset + millisecond);
  const verified = getZonedDateTimeParts(resolved, timeZone);

  if (
    verified.year !== target.year ||
    verified.month !== target.month ||
    verified.day !== target.day ||
    verified.hour !== target.hour ||
    verified.minute !== target.minute ||
    verified.second !== target.second
  ) {
    throw new InvalidDateTimeError(
      'Local date-time does not exist in the business time zone',
    );
  }

  return resolved;
}
