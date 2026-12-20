import { Transform } from 'class-transformer';
import { IsString, MinLength, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { defaultBusinessTimeZone } from '../domain/dates/date-time';
import { IsIanaTimeZone } from '../domain/dates/time-zone.validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class UpdateBusinessDto {
  @ApiPropertyOptional({ type: String, example: 'My bakery', minLength: 1 })
  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({
    type: String,
    description:
      'IANA time zone used to evaluate effective dates for this business.',
    example: defaultBusinessTimeZone,
  })
  @Transform(({ value }) => trimString(value))
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIanaTimeZone()
  timeZone?: string;
}
