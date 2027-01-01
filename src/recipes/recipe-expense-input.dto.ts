import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsDatabaseDecimal } from '../domain/decimal/database-decimal.validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class RecipeExpenseInputDto {
  @ApiProperty({ type: String, minLength: 1, example: 'Packaging' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiProperty({
    type: String,
    description: 'Non-negative amount in the business currency.',
    example: '125.50',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsDatabaseDecimal('non-negative')
  amount!: string;
}
