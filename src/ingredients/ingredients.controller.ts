import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { AddIngredientPriceDto } from './add-ingredient-price.dto';
import { CompatibleUnitsResponseDto } from './compatible-units-response.dto';
import { CreateIngredientDto } from './create-ingredient.dto';
import { IngredientPriceResponseDto } from './ingredient-price-response.dto';
import { IngredientResponseDto } from './ingredient-response.dto';
import { IngredientsQueryDto } from './ingredients-query.dto';
import { IngredientsService } from './ingredients.service';
import { UpdateIngredientDto } from './update-ingredient.dto';

@ApiTags('ingredients')
@ApiBearerAuth('bearer')
@ApiNotFoundResponse({
  description: 'Business, ingredient, or category not found for the user.',
})
@Controller('businesses/:businessId/ingredients')
export class IngredientsController {
  constructor(private readonly ingredientsService: IngredientsService) {}

  @Get()
  @ApiOperation({ summary: 'List business ingredients and applicable prices' })
  @ApiOkResponse({ type: IngredientResponseDto, isArray: true })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiQuery({
    name: 'categoryId',
    required: false,
    type: String,
    format: 'uuid',
  })
  @ApiQuery({
    name: 'asOf',
    required: false,
    type: String,
    format: 'date-time',
  })
  @ApiQuery({
    name: 'includeArchived',
    required: false,
    type: Boolean,
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Query() query: IngredientsQueryDto,
  ): Promise<IngredientResponseDto[]> {
    return this.ingredientsService.list(user, businessId, query);
  }

  @Get(':ingredientId')
  @ApiOperation({ summary: 'Get an ingredient and its applicable price' })
  @ApiOkResponse({ type: IngredientResponseDto })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  @ApiQuery({
    name: 'asOf',
    required: false,
    type: String,
    format: 'date-time',
  })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
    @Query() query: IngredientsQueryDto,
  ): Promise<IngredientResponseDto> {
    return this.ingredientsService.get(
      user,
      businessId,
      ingredientId,
      query.asOf,
    );
  }

  @Post()
  @ApiOperation({
    summary: 'Create an ingredient and its initial package-price history entry',
  })
  @ApiBody({ type: CreateIngredientDto })
  @ApiCreatedResponse({ type: IngredientResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Body() input: CreateIngredientDto,
  ): Promise<IngredientResponseDto> {
    return this.ingredientsService.create(user, businessId, input);
  }

  @Patch(':ingredientId')
  @ApiOperation({ summary: 'Update ingredient descriptive fields' })
  @ApiBody({ type: UpdateIngredientDto })
  @ApiOkResponse({ type: IngredientResponseDto })
  @ApiBadRequestResponse({
    description:
      'Update payload is empty or the ingredient is currently archived.',
  })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
    @Body() input: UpdateIngredientDto,
  ): Promise<IngredientResponseDto> {
    return this.ingredientsService.update(
      user,
      businessId,
      ingredientId,
      input,
    );
  }

  @Get(':ingredientId/compatible-units')
  @ApiOperation({
    summary: 'List measurement units compatible with this ingredient',
  })
  @ApiOkResponse({ type: CompatibleUnitsResponseDto })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  getCompatibleUnits(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
  ): Promise<CompatibleUnitsResponseDto> {
    return this.ingredientsService.getCompatibleUnits(
      user,
      businessId,
      ingredientId,
    );
  }

  @Post(':ingredientId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Archive an ingredient while preserving its price history',
  })
  @ApiOkResponse({ type: IngredientResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
  ): Promise<IngredientResponseDto> {
    return this.ingredientsService.archive(user, businessId, ingredientId);
  }

  @Post(':ingredientId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore an archived ingredient' })
  @ApiOkResponse({ type: IngredientResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
  ): Promise<IngredientResponseDto> {
    return this.ingredientsService.restore(user, businessId, ingredientId);
  }

  @Get(':ingredientId/prices')
  @ApiOperation({ summary: 'List immutable ingredient price history' })
  @ApiOkResponse({ type: IngredientPriceResponseDto, isArray: true })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  listPriceHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
  ): Promise<IngredientPriceResponseDto[]> {
    return this.ingredientsService.listPriceHistory(
      user,
      businessId,
      ingredientId,
    );
  }

  @Post(':ingredientId/prices')
  @ApiOperation({ summary: 'Append a new ingredient package-price version' })
  @ApiBody({ type: AddIngredientPriceDto })
  @ApiCreatedResponse({ type: IngredientPriceResponseDto })
  @ApiBadRequestResponse({
    description:
      'Purchase unit is incompatible with the ingredient or the ingredient is archived.',
  })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'ingredientId', type: String, format: 'uuid' })
  addPrice(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('ingredientId', new ParseUUIDPipe()) ingredientId: string,
    @Body() input: AddIngredientPriceDto,
  ): Promise<IngredientPriceResponseDto> {
    return this.ingredientsService.addPrice(
      user,
      businessId,
      ingredientId,
      input,
    );
  }
}
