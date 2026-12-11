const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

export class InvalidDecimalValueError extends Error {
  constructor() {
    super('Value must be a decimal string without exponent notation');
    this.name = InvalidDecimalValueError.name;
  }
}

export class InvalidDecimalScaleError extends Error {
  constructor() {
    super('Decimal scale must be a non-negative safe integer');
    this.name = InvalidDecimalScaleError.name;
  }
}

export class InvalidDecimalShiftError extends Error {
  constructor() {
    super('Decimal shift must be a safe integer');
    this.name = InvalidDecimalShiftError.name;
  }
}

export class DivisionByZeroError extends Error {
  constructor() {
    super('Cannot divide by zero');
    this.name = DivisionByZeroError.name;
  }
}

function powerOfTen(exponent: number): bigint {
  return 10n ** BigInt(exponent);
}

function validateScale(scale: number): void {
  if (!Number.isSafeInteger(scale) || scale < 0) {
    throw new InvalidDecimalScaleError();
  }
}

function divideHalfUp(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;

  if (remainder === 0n) {
    return quotient;
  }

  const absoluteRemainder = remainder < 0n ? -remainder : remainder;
  const absoluteDenominator = denominator < 0n ? -denominator : denominator;
  if (absoluteRemainder * 2n < absoluteDenominator) {
    return quotient;
  }

  return quotient + (numerator < 0n !== denominator < 0n ? -1n : 1n);
}

export class DecimalValue {
  private constructor(
    private readonly coefficient: bigint,
    private readonly scale: number,
  ) {}

  static fromString(value: string): DecimalValue {
    if (typeof value !== 'string' || !decimalPattern.test(value)) {
      throw new InvalidDecimalValueError();
    }

    const negative = value.startsWith('-');
    const unsignedValue = value.replace(/^[+-]/, '');
    const [integerPart = '', fractionPart = ''] = unsignedValue.split('.');
    const digits = `${integerPart || '0'}${fractionPart}`;
    const coefficient = BigInt(`${negative ? '-' : ''}${digits}`);

    return DecimalValue.create(coefficient, fractionPart.length);
  }

  add(other: DecimalValue): DecimalValue {
    const scale = Math.max(this.scale, other.scale);
    const left = this.coefficient * powerOfTen(scale - this.scale);
    const right = other.coefficient * powerOfTen(scale - other.scale);

    return DecimalValue.create(left + right, scale);
  }

  subtract(other: DecimalValue): DecimalValue {
    const scale = Math.max(this.scale, other.scale);
    const left = this.coefficient * powerOfTen(scale - this.scale);
    const right = other.coefficient * powerOfTen(scale - other.scale);

    return DecimalValue.create(left - right, scale);
  }

  isPositive(): boolean {
    return this.coefficient > 0n;
  }

  isNonNegative(): boolean {
    return this.coefficient >= 0n;
  }

  multiply(other: DecimalValue): DecimalValue {
    return DecimalValue.create(
      this.coefficient * other.coefficient,
      this.scale + other.scale,
    );
  }

  divide(other: DecimalValue, resultScale: number): DecimalValue {
    validateScale(resultScale);
    if (other.coefficient === 0n) {
      throw new DivisionByZeroError();
    }

    const numerator = this.coefficient * powerOfTen(other.scale + resultScale);
    const denominator = other.coefficient * powerOfTen(this.scale);

    return DecimalValue.create(
      divideHalfUp(numerator, denominator),
      resultScale,
    );
  }

  shift(decimalPlaces: number): DecimalValue {
    if (!Number.isSafeInteger(decimalPlaces)) {
      throw new InvalidDecimalShiftError();
    }

    const resultingScale = this.scale - decimalPlaces;
    if (resultingScale >= 0) {
      return DecimalValue.create(this.coefficient, resultingScale);
    }

    return DecimalValue.create(
      this.coefficient * powerOfTen(-resultingScale),
      0,
    );
  }

  round(resultScale: number): DecimalValue {
    validateScale(resultScale);
    if (resultScale >= this.scale) {
      return this;
    }

    const divisor = powerOfTen(this.scale - resultScale);
    return DecimalValue.create(
      divideHalfUp(this.coefficient, divisor),
      resultScale,
    );
  }

  toString(): string {
    const negative = this.coefficient < 0n;
    const digits = (negative ? -this.coefficient : this.coefficient).toString();
    const paddedDigits = digits.padStart(this.scale + 1, '0');
    const integerPart =
      this.scale === 0 ? paddedDigits : paddedDigits.slice(0, -this.scale);
    const fractionPart =
      this.scale === 0
        ? ''
        : paddedDigits.slice(-this.scale).replace(/0+$/, '');
    const sign = negative && this.coefficient !== 0n ? '-' : '';

    return `${sign}${integerPart}${fractionPart ? `.${fractionPart}` : ''}`;
  }

  toFixed(resultScale: number): string {
    validateScale(resultScale);
    const coefficient =
      resultScale >= this.scale
        ? this.coefficient * powerOfTen(resultScale - this.scale)
        : divideHalfUp(this.coefficient, powerOfTen(this.scale - resultScale));
    const negative = coefficient < 0n;
    const digits = (negative ? -coefficient : coefficient).toString();
    const paddedDigits = digits.padStart(resultScale + 1, '0');

    if (resultScale === 0) {
      return `${negative && coefficient !== 0n ? '-' : ''}${paddedDigits}`;
    }

    const integerPart = paddedDigits.slice(0, -resultScale);
    const fractionPart = paddedDigits.slice(-resultScale);
    const sign = negative && coefficient !== 0n ? '-' : '';

    return `${sign}${integerPart}.${fractionPart}`;
  }

  private static create(coefficient: bigint, scale: number): DecimalValue {
    if (coefficient === 0n) {
      return new DecimalValue(0n, 0);
    }

    let normalizedCoefficient = coefficient;
    let normalizedScale = scale;

    while (normalizedScale > 0 && normalizedCoefficient % 10n === 0n) {
      normalizedCoefficient /= 10n;
      normalizedScale -= 1;
    }

    return new DecimalValue(normalizedCoefficient, normalizedScale);
  }
}
