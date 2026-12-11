import { ApiProperty } from '@nestjs/swagger';
import { IngredientPriceResponseDto } from './ingredient-price-response.dto';

export class IngredientResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'Bread flour' })
  name!: string;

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

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
