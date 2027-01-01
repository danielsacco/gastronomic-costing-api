import { Transform } from 'class-transformer';
import { IsIn, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsDatabaseDecimal } from '../domain/decimal/database-decimal.validator';
import { measurementUnits } from '../domain/units/units';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class RecipeIngredientInputDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  ingredientId!: string;

  @ApiProperty({
    type: String,
    description: 'Positive usage quantity, represented as a decimal string.',
    example: '250',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsDatabaseDecimal('positive')
  quantity!: string;

  @ApiProperty({ type: String, enum: measurementUnits })
  @IsIn(measurementUnits)
  unit!: (typeof measurementUnits)[number];
}
