import { Module } from '@nestjs/common';

import { DishesModule } from '../dishes/dishes.module';
import { DailyLimitController } from './daily-limit.controller';
import { DiaryDaysController } from './diary-days.controller';
import { DiaryEntriesController } from './diary-entries.controller';
import { FoodDiaryRepository } from './food-diary.repository';
import { FoodDiaryService } from './food-diary.service';

@Module({
  imports: [DishesModule],
  controllers: [DiaryEntriesController, DiaryDaysController, DailyLimitController],
  providers: [FoodDiaryService, FoodDiaryRepository],
})
export class FoodDiaryModule {}
