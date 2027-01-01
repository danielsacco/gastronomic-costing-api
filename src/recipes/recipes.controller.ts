import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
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
import { CreateRecipeDto } from './create-recipe.dto';
import { RecipeResponseDto } from './recipe-response.dto';
import { RecipesQueryDto } from './recipes-query.dto';
import { RecipesService } from './recipes.service';
import { UpdateRecipeDto } from './update-recipe.dto';

const maximumImageSize = 5 * 1024 * 1024;

@ApiTags('recipes')
@ApiBearerAuth('bearer')
@ApiNotFoundResponse({
  description:
    'Business, recipe, category, or ingredient not found for the user.',
})
@Controller('businesses/:businessId/recipes')
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  @ApiOperation({ summary: 'List recipes in a business' })
  @ApiOkResponse({ type: RecipeResponseDto, isArray: true })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiQuery({
    name: 'includeArchived',
    required: false,
    type: Boolean,
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Query() query: RecipesQueryDto,
  ): Promise<RecipeResponseDto[]> {
    return this.recipesService.list(user, businessId, query);
  }

  @Get(':recipeId/image')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Download a private recipe image' })
  @ApiOkResponse({
    description: 'Recipe image for an authorized business member.',
    content: {
      'image/jpeg': { schema: { type: 'string', format: 'binary' } },
      'image/png': { schema: { type: 'string', format: 'binary' } },
      'image/webp': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'recipeId', type: String, format: 'uuid' })
  async getImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('recipeId', new ParseUUIDPipe()) recipeId: string,
  ): Promise<StreamableFile> {
    const image = await this.recipesService.getImage(
      user,
      businessId,
      recipeId,
    );

    return new StreamableFile(image.buffer, {
      type: image.mimeType,
      disposition: 'inline',
    });
  }

  @Get(':recipeId')
  @ApiOperation({ summary: 'Get a recipe and its ordered contents' })
  @ApiOkResponse({ type: RecipeResponseDto })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'recipeId', type: String, format: 'uuid' })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('recipeId', new ParseUUIDPipe()) recipeId: string,
  ): Promise<RecipeResponseDto> {
    return this.recipesService.get(user, businessId, recipeId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a recipe and its ordered contents' })
  @ApiBody({ type: CreateRecipeDto })
  @ApiCreatedResponse({ type: RecipeResponseDto })
  @ApiBadRequestResponse({
    description:
      'Recipe yield, ingredient quantities, units, or expense amounts are invalid.',
  })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Body() input: CreateRecipeDto,
  ): Promise<RecipeResponseDto> {
    return this.recipesService.create(user, businessId, input);
  }

  @Patch(':recipeId')
  @ApiOperation({
    summary: 'Update recipe fields and optionally replace ordered contents',
  })
  @ApiBody({ type: UpdateRecipeDto })
  @ApiOkResponse({ type: RecipeResponseDto })
  @ApiBadRequestResponse({
    description:
      'Recipe update is empty, the recipe is archived, or a relationship or value is invalid.',
  })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'recipeId', type: String, format: 'uuid' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('recipeId', new ParseUUIDPipe()) recipeId: string,
    @Body() input: UpdateRecipeDto,
  ): Promise<RecipeResponseDto> {
    return this.recipesService.update(user, businessId, recipeId, input);
  }

  @Post(':recipeId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a recipe without deleting its contents' })
  @ApiOkResponse({ type: RecipeResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'recipeId', type: String, format: 'uuid' })
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('recipeId', new ParseUUIDPipe()) recipeId: string,
  ): Promise<RecipeResponseDto> {
    return this.recipesService.archive(user, businessId, recipeId);
  }

  @Post(':recipeId/image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: maximumImageSize, files: 1 },
    }),
  )
  @ApiOperation({ summary: 'Upload a private recipe image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: { image: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({ type: RecipeResponseDto })
  @ApiBadRequestResponse({
    description: 'Image must be a JPEG, PNG, or WebP file up to 5 MiB.',
  })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'recipeId', type: String, format: 'uuid' })
  uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('recipeId', new ParseUUIDPipe()) recipeId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<RecipeResponseDto> {
    return this.recipesService.uploadImage(user, businessId, recipeId, file);
  }

  @Post(':recipeId/image/remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a recipe image' })
  @ApiOkResponse({ type: RecipeResponseDto })
  @ApiForbiddenResponse({ description: 'Viewer membership cannot write.' })
  @ApiParam({ name: 'businessId', type: String, format: 'uuid' })
  @ApiParam({ name: 'recipeId', type: String, format: 'uuid' })
  removeImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Param('recipeId', new ParseUUIDPipe()) recipeId: string,
  ): Promise<RecipeResponseDto> {
    return this.recipesService.removeImage(user, businessId, recipeId);
  }
}
