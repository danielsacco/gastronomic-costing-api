import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBody,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { BusinessResponseDto } from './business-response.dto';
import { BusinessesService } from './businesses.service';
import { CreateBusinessDto } from './create-business.dto';

@ApiTags('businesses')
@ApiBearerAuth('bearer')
@ApiUnauthorizedResponse({
  description: 'A valid bearer access token is required.',
})
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a business for the authenticated user' })
  @ApiBody({ type: CreateBusinessDto })
  @ApiCreatedResponse({ type: BusinessResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: CreateBusinessDto,
  ): Promise<BusinessResponseDto> {
    return this.businessesService.create(user, input);
  }

  @Get()
  @ApiOperation({
    summary: 'List businesses the authenticated user belongs to',
  })
  @ApiOkResponse({ type: BusinessResponseDto, isArray: true })
  list(@CurrentUser() user: AuthenticatedUser): Promise<BusinessResponseDto[]> {
    return this.businessesService.listForUser(user);
  }

  @Get(':businessId')
  @ApiOperation({ summary: 'Get a business the authenticated user belongs to' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: BusinessResponseDto })
  @ApiNotFoundResponse({ description: 'Business not found.' })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
  ): Promise<BusinessResponseDto> {
    return this.businessesService.getForUser(user, businessId);
  }
}
