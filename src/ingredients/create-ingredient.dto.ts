import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PackagePriceInputDto } from './package-price-input.dto';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateIngredientDto extends PackagePriceInputDto {
  @ApiProperty({ type: String, example: 'Bread flour', minLength: 1 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiPropertyOptional({ type: String, example: 'FLOUR-001' })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ type: String, example: 'Mill brand' })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  brand?: string;

  @ApiPropertyOptional({ type: String, example: 'High-protein wheat flour' })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
