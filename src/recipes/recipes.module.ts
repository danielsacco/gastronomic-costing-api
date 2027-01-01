import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { RecipeImageStorageService } from './recipe-image-storage.service';
import { RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';

@Module({
  imports: [BusinessesModule],
  controllers: [RecipesController],
  providers: [RecipesService, RecipeImageStorageService],
})
export class RecipesModule {}
