import { ApiProperty } from '@nestjs/swagger';
import { CategoryType } from '../generated/prisma/client';

export class CategoryResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'Dry goods' })
  name!: string;

  @ApiProperty({
    type: String,
    enum: Object.values(CategoryType),
    enumName: 'CategoryType',
  })
  type!: CategoryType;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}
