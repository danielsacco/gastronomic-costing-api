import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AuthSessionResponseDto {
  @ApiProperty({
    type: String,
    description: 'Authenticated identity subject.',
  })
  subject!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Email claim, when provided by the issuer.',
  })
  email?: string;
}
