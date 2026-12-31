import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import type { auth } from '../../auth/auth';

import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { DiaryDayResponseDto } from './dtos/diary-day-response.dto';
import { FoodDiaryService } from './food-diary.service';

@ApiTags('diary-days')
@Controller('diary-days')
export class DiaryDaysController {
  constructor(@Inject(FoodDiaryService) private readonly foodDiaryService: FoodDiaryService) {}

  @Get('today')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: DiaryDayResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async findToday(@Session() session: UserSession<typeof auth>): Promise<DiaryDayResponseDto> {
    return this.foodDiaryService.findToday(session.user.id);
  }

  @Get(':date')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: DiaryDayResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async findOne(
    @Session() session: UserSession<typeof auth>,
    @Param('date') date: string,
  ): Promise<DiaryDayResponseDto> {
    return this.foodDiaryService.findDay(session.user.id, date);
  }
}
