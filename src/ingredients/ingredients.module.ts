import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { IngredientsController } from './ingredients.controller';
import { IngredientsService } from './ingredients.service';

@Module({
  imports: [BusinessesModule],
  controllers: [IngredientsController],
  providers: [IngredientsService],
})
export class IngredientsModule {}
