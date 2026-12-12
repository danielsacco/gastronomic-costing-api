import { ApiProperty } from '@nestjs/swagger';
import { measurementUnits } from '../domain/units/units';
import type { MeasurementUnit } from '../domain/units/units';

export class CompatibleUnitsResponseDto {
  @ApiProperty({
    type: String,
    enum: measurementUnits,
    isArray: true,
    example: ['kg', 'g'],
  })
  units!: MeasurementUnit[];
}
