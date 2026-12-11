import { Transform } from 'class-transformer';
import { IsISO4217CurrencyCode, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeCurrencyCode(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class CreateBusinessDto {
  @ApiProperty({ type: String, example: 'My bakery', minLength: 1 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty({
    type: String,
    description: 'Business currency as an ISO 4217 currency code.',
    example: 'ARS',
  })
  @Transform(({ value }) => normalizeCurrencyCode(value))
  @IsString()
  @IsISO4217CurrencyCode()
  currencyCode!: string;
}
