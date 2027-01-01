import { ApiProperty } from '@nestjs/swagger';
import { measurementUnits } from '../domain/units/units';

export class RecipeIngredientResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  ingredientId!: string;

  @ApiProperty({ type: String })
  ingredientName!: string;

  @ApiProperty({ type: String })
  quantity!: string;

  @ApiProperty({ type: String, enum: measurementUnits })
  unit!: (typeof measurementUnits)[number];

  @ApiProperty({ type: Number })
  position!: number;
}

export class RecipeStepResponseDto {
  @ApiProperty({ type: String })
  instruction!: string;

  @ApiProperty({ type: Number })
  position!: number;
}

export class RecipeExpenseResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  description!: string;

  @ApiProperty({ type: String })
  amount!: string;

  @ApiProperty({ type: Number })
  position!: number;
}

export class RecipeResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  businessId!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String })
  description!: string;

  @ApiProperty({ type: String })
  servingYield!: string;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'uri-reference' })
  imageUrl!: string | null;

  @ApiProperty({ type: String, nullable: true })
  archivedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: RecipeIngredientResponseDto, isArray: true })
  ingredients!: RecipeIngredientResponseDto[];

  @ApiProperty({ type: RecipeStepResponseDto, isArray: true })
  steps!: RecipeStepResponseDto[];

  @ApiProperty({ type: RecipeExpenseResponseDto, isArray: true })
  expenses!: RecipeExpenseResponseDto[];
}
