import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { EnergyType } from '../generated/prisma/client';
import { CreateEnergyRateDto } from './create-energy-rate.dto';
import {
  CurrentEnergyRatesResponseDto,
  EnergyRateResponseDto,
} from './energy-rate-response.dto';
import {
  CurrentEnergyRatesQueryDto,
  EnergyRatesQueryDto,
} from './energy-rates-query.dto';
import { EnergyRatesService } from './energy-rates.service';

@ApiTags('energy-rates')
@ApiBearerAuth('bearer')
@ApiNotFoundResponse({
  description: 'Business not found for the authenticated user.',
})
@Controller('businesses/:businessId/energy-rates')
export class EnergyRatesController {
  constructor(private readonly energyRatesService: EnergyRatesService) {}

  @Get()
  @ApiOperation({ summary: 'List historical energy rates for a business' })
  @ApiOkResponse({ type: EnergyRateResponseDto, isArray: true })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'energyType', required: false, enum: EnergyType })
  listHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Query() query: EnergyRatesQueryDto,
  ): Promise<EnergyRateResponseDto[]> {
    return this.energyRatesService.listHistory(
      user,
      businessId,
      query.energyType,
    );
  }

  @Get('current')
  @ApiOperation({
    summary:
      'Resolve the electricity and gas rates effective at a given timestamp',
  })
  @ApiOkResponse({ type: CurrentEnergyRatesResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid asOf timestamp.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiQuery({
    name: 'asOf',
    required: false,
    type: String,
    format: 'date-time',
  })
  getCurrent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Query() query: CurrentEnergyRatesQueryDto,
  ): Promise<CurrentEnergyRatesResponseDto> {
    return this.energyRatesService.getCurrent(user, businessId, query.asOf);
  }

  @Post()
  @ApiOperation({
    summary: 'Append a new electricity or gas rate entry (administrators only)',
  })
  @ApiBody({ type: CreateEnergyRateDto })
  @ApiCreatedResponse({ type: EnergyRateResponseDto })
  @ApiBadRequestResponse({
    description:
      'Rate value, energy type, or effectiveAt timestamp is invalid.',
  })
  @ApiForbiddenResponse({
    description: 'Only business administrators can create energy rates.',
  })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Body() input: CreateEnergyRateDto,
  ): Promise<EnergyRateResponseDto> {
    return this.energyRatesService.create(user, businessId, input);
  }
}
