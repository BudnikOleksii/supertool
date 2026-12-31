import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Body, Controller, Inject, Put, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import type { auth } from '../../auth/auth';

import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { DailyLimitResponseDto } from './dtos/daily-limit-response.dto';
import { SetDailyLimitDto } from './dtos/set-daily-limit.dto';
import { FoodDiaryService } from './food-diary.service';

@ApiTags('daily-limit')
@Controller('daily-limit')
export class DailyLimitController {
  constructor(@Inject(FoodDiaryService) private readonly foodDiaryService: FoodDiaryService) {}

  @Put()
  @UseGuards(AuthGuard)
  @ApiBody({ type: SetDailyLimitDto })
  @ApiOkResponse({ type: DailyLimitResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async set(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: SetDailyLimitDto,
  ): Promise<DailyLimitResponseDto> {
    return this.foodDiaryService.setDailyLimit(session.user.id, dto);
  }
}
