import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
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
import { CategoryType } from '../generated/prisma/client';
import { CategoriesQueryDto } from './categories-query.dto';
import { CategoriesService } from './categories.service';
import { CategoryResponseDto } from './category-response.dto';
import { CreateCategoryDto } from './create-category.dto';
import { UpdateCategoryDto } from './update-category.dto';

@ApiTags('categories')
@ApiBearerAuth('bearer')
@ApiNotFoundResponse({
  description: 'Business or category not found for the authenticated user.',
})
@Controller('businesses/:businessId/categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List categories in a business' })
  @ApiOkResponse({ type: CategoryResponseDto, isArray: true })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'type', required: false, enum: CategoryType })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Query() query: CategoriesQueryDto,
  ): Promise<CategoryResponseDto[]> {
    return this.categoriesService.list(user, businessId, query.type);
  }

  @Get(':categoryId')
  @ApiOperation({ summary: 'Get a category in a business' })
  @ApiOkResponse({ type: CategoryResponseDto })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'categoryId', type: String, format: 'uuid' })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
  ): Promise<CategoryResponseDto> {
    return this.categoriesService.get(user, businessId, categoryId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a category in a business' })
  @ApiBody({ type: CreateCategoryDto })
  @ApiCreatedResponse({ type: CategoryResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiConflictResponse({ description: 'Category name and type already exist.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Body() input: CreateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return this.categoriesService.create(user, businessId, input);
  }

  @Patch(':categoryId')
  @ApiOperation({ summary: 'Rename a category in a business' })
  @ApiBody({ type: UpdateCategoryDto })
  @ApiOkResponse({ type: CategoryResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiConflictResponse({ description: 'Category name and type already exist.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'categoryId', type: String, format: 'uuid' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @Body() input: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return this.categoriesService.update(user, businessId, categoryId, input);
  }
}
