import { ApiProperty } from '@nestjs/swagger';
import { BusinessRole } from '../generated/prisma/client';

export class BusinessResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'My bakery' })
  name!: string;

  @ApiProperty({
    type: String,
    description: 'Business currency as an ISO 4217 currency code.',
    example: 'ARS',
  })
  currencyCode!: string;

  @ApiProperty({
    type: String,
    description: 'IANA time zone for evaluating effective dates.',
    example: 'America/Argentina/Buenos_Aires',
  })
  timeZone!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({
    type: String,
    enum: Object.values(BusinessRole),
    enumName: 'BusinessRole',
  })
  role!: BusinessRole;
}
