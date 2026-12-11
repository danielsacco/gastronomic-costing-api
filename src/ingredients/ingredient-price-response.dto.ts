import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { measurementUnits } from '../domain/units/units';

export class IngredientPriceResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, enum: measurementUnits, example: 'kg' })
  purchaseUnit!: string;

  @ApiProperty({ type: String, example: '1.5' })
  packageQuantity!: string;

  @ApiProperty({ type: String, example: '1250.00' })
  packagePrice!: string;

  @ApiProperty({ type: String, example: '833.333333333333333333' })
  unitCost!: string;

  @ApiProperty({ type: String, example: 'ARS' })
  currencyCode!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  effectiveAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiPropertyOptional({ type: String })
  source?: string;

  @ApiPropertyOptional({ type: String })
  note?: string;
}
