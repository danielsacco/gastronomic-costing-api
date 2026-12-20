import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnergyType } from '../generated/prisma/client';
import { IsEffectiveDateTime } from '../domain/dates/effective-date-time.validator';
import { IsDatabaseDecimal } from '../domain/decimal/database-decimal.validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateEnergyRateDto {
  @ApiProperty({
    type: String,
    enum: Object.values(EnergyType),
    enumName: 'EnergyType',
    example: EnergyType.ELECTRICITY,
  })
  @IsEnum(EnergyType)
  energyType!: EnergyType;

  @ApiProperty({
    type: String,
    description:
      'Tariff per kWh (electricity) or per m³ (gas); a non-negative decimal fitting NUMERIC(38,18).',
    example: '142.50',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsDatabaseDecimal('non-negative')
  rate!: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Edenor',
    description: 'Optional energy provider or service name.',
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  provider?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description:
      'Effective timestamp (offset-aware ISO date-time or local date-time in the business time zone). Defaults to now.',
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsEffectiveDateTime()
  effectiveAt?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Summer tariff update',
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  note?: string;
}
