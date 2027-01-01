import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RecipesQueryDto {
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }) => {
    const input: unknown = value;
    if (input === 'true') return true;
    if (input === 'false') return false;
    return input;
  })
  @IsBoolean()
  includeArchived?: boolean;
}
