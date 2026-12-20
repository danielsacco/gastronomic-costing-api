import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnergyType } from '../generated/prisma/client';

export class EnergyRateResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    enum: Object.values(EnergyType),
    enumName: 'EnergyType',
  })
  energyType!: EnergyType;

  @ApiProperty({
    type: String,
    enum: ['kWh', 'm³'],
    example: 'kWh',
  })
  unit!: string;

  @ApiProperty({
    type: String,
    description: 'Normalized decimal rate per energy unit.',
    example: '142.5',
  })
  rate!: string;

  @ApiProperty({ type: String, example: 'ARS' })
  currencyCode!: string;

  @ApiPropertyOptional({ type: String, example: 'Edenor' })
  provider?: string;

  @ApiProperty({ type: String, format: 'date-time' })
  effectiveAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiPropertyOptional({ type: String, example: 'Summer tariff update' })
  note?: string;
}

export class CurrentEnergyRatesResponseDto {
  @ApiProperty({ type: String, format: 'date-time' })
  asOf!: string;

  @ApiProperty({ type: String, example: 'America/Argentina/Buenos_Aires' })
  timeZone!: string;

  @ApiProperty({ type: EnergyRateResponseDto, nullable: true })
  electricity!: EnergyRateResponseDto | null;

  @ApiProperty({ type: EnergyRateResponseDto, nullable: true })
  gas!: EnergyRateResponseDto | null;
}
