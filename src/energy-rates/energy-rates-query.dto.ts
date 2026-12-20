import { Transform } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { EnergyType } from '../generated/prisma/client';
import { IsEffectiveDateTime } from '../domain/dates/effective-date-time.validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class EnergyRatesQueryDto {
  @ApiPropertyOptional({
    type: String,
    enum: Object.values(EnergyType),
    enumName: 'EnergyType',
    description: 'Filter rate history by energy type.',
  })
  @IsOptional()
  @IsEnum(EnergyType)
  energyType?: EnergyType;
}

export class CurrentEnergyRatesQueryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description:
      'Select the rates effective at this timestamp (evaluated in the business time zone when no offset is provided); defaults to now.',
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsEffectiveDateTime()
  asOf?: string;
}
