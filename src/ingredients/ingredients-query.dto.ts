import { Transform } from 'class-transformer';
import { IsDateString, IsOptional, IsUUID, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { dateTimeWithTimezonePattern } from '../domain/dates/date-time';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class IngredientsQueryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Filter ingredients by category.',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description:
      'Resolve the package price effective at this timestamp; defaults to now.',
  })
  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @Matches(dateTimeWithTimezonePattern)
  @IsDateString({ strict: true })
  asOf?: string;
}
