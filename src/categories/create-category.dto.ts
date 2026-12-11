import { Transform } from 'class-transformer';
import { IsEnum, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CategoryType } from '../generated/prisma/client';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateCategoryDto {
  @ApiProperty({ type: String, example: 'Dry goods', minLength: 1 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty({
    type: String,
    enum: Object.values(CategoryType),
    enumName: 'CategoryType',
  })
  @IsEnum(CategoryType)
  type!: CategoryType;
}
