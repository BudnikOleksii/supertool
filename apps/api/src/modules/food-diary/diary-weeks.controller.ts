import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import type { auth } from '../../auth/auth';

import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { DiaryWeekResponseDto } from './dtos/diary-week-response.dto';
import { FoodDiaryService } from './food-diary.service';

@ApiTags('diary-weeks')
@Controller('diary-weeks')
export class DiaryWeeksController {
  constructor(@Inject(FoodDiaryService) private readonly foodDiaryService: FoodDiaryService) {}

  @Get('current')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: DiaryWeekResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async findCurrent(@Session() session: UserSession<typeof auth>): Promise<DiaryWeekResponseDto> {
    return this.foodDiaryService.findCurrentWeek(session.user.id);
  }

  @Get(':date')
  @ApiOperation({ summary: 'The week that holds the date' })
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: DiaryWeekResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async findOne(
    @Session() session: UserSession<typeof auth>,
    @Param('date') date: string,
  ): Promise<DiaryWeekResponseDto> {
    return this.foodDiaryService.findWeek(session.user.id, date);
  }
}
