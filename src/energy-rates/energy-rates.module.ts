import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { EnergyRatesController } from './energy-rates.controller';
import { EnergyRatesService } from './energy-rates.service';

@Module({
  imports: [BusinessesModule],
  controllers: [EnergyRatesController],
  providers: [EnergyRatesService],
  exports: [EnergyRatesService],
})
export class EnergyRatesModule {}
