import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class UpdateIngredientDto {
  @ApiPropertyOptional({ type: String, example: 'Bread flour', minLength: 1 })
  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({ type: String, example: 'FLOUR-001', nullable: true })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  code?: string | null;

  @ApiPropertyOptional({ type: String, example: 'Mill brand', nullable: true })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  brand?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'High-protein wheat flour',
    nullable: true,
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;
}
