import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryType } from '../generated/prisma/client';

export class CategoriesQueryDto {
  @ApiPropertyOptional({
    type: String,
    enum: Object.values(CategoryType),
    enumName: 'CategoryType',
  })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;
}
