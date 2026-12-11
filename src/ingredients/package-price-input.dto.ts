import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { measurementUnits } from '../domain/units/units';
import { IsDatabaseDecimal } from '../domain/decimal/database-decimal.validator';
import { dateTimeWithTimezonePattern } from '../domain/dates/date-time';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class PackagePriceInputDto {
  @ApiProperty({
    type: String,
    enum: measurementUnits,
    example: 'kg',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsIn(measurementUnits)
  purchaseUnit!: string;

  @ApiProperty({
    type: String,
    description: 'Package quantity; a positive decimal fitting NUMERIC(38,18).',
    example: '1.5',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsDatabaseDecimal('positive')
  packageQuantity!: string;

  @ApiProperty({
    type: String,
    description:
      'Total package price; a non-negative decimal fitting NUMERIC(38,18).',
    example: '1250.00',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsDatabaseDecimal('non-negative')
  packagePrice!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Effective timestamp. Defaults to the current time.',
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @Matches(dateTimeWithTimezonePattern)
  @IsDateString({ strict: true })
  effectiveAt?: string;

  @ApiPropertyOptional({ type: String, example: 'Supplier invoice 123' })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional({ type: String, example: 'Seasonal price' })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  note?: string;
}
