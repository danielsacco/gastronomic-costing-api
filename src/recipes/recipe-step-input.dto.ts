import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class RecipeStepInputDto {
  @ApiProperty({ type: String, minLength: 1, example: 'Preheat the oven.' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(1)
  instruction!: string;
}
