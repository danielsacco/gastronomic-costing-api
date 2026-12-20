import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { dateTimeWithTimezonePattern } from '../domain/dates/date-time';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function parseBooleanQuery(value: unknown): unknown {
  if (value === true || value === 'true') {
    return true;
  }
  if (value === false || value === 'false') {
    return false;
  }
  return value;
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

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'Include archived ingredients in the listing.',
  })
  @Transform(({ value }) => parseBooleanQuery(value))
  @IsOptional()
  @IsBoolean()
  includeArchived?: boolean;
}
