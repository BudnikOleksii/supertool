import { Module } from '@nestjs/common';

import { DishesController } from './dishes.controller';
import { DishesRepository } from './dishes.repository';
import { DishesService } from './dishes.service';

@Module({
  controllers: [DishesController],
  providers: [DishesService, DishesRepository],
  exports: [DishesService],
})
export class DishesModule {}
