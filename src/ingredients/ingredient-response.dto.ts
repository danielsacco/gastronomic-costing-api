import { ApiProperty } from '@nestjs/swagger';
import { measurementUnits } from '../domain/units/units';
import type { MeasurementUnit } from '../domain/units/units';
import { IngredientPriceResponseDto } from './ingredient-price-response.dto';

export class IngredientResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'Bread flour' })
  name!: string;

  @ApiProperty({
    type: String,
    enum: measurementUnits,
    example: 'kg',
    description:
      'Original purchase unit anchoring compatible measurement units for this ingredient.',
  })
  purchaseUnit!: MeasurementUnit;

  @ApiProperty({ type: String, nullable: true })
  code!: string | null;

  @ApiProperty({ type: String, nullable: true })
  brand!: string | null;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiProperty({
    type: IngredientPriceResponseDto,
    nullable: true,
    description: 'Price effective at the requested as-of timestamp.',
  })
  currentPrice!: IngredientPriceResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
