import type { UserSession } from '@thallesp/nestjs-better-auth';

import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { auth } from '../../auth/auth';

import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { NulFreePipe } from '../../shared/pipes/nul-free.pipe';
import { CreateDiaryEntryDto } from './dtos/create-diary-entry.dto';
import { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';
import { UpdateDiaryEntryDto } from './dtos/update-diary-entry.dto';
import { FoodDiaryService } from './food-diary.service';

@ApiTags('diary-entries')
@Controller('diary-entries')
export class DiaryEntriesController {
  constructor(@Inject(FoodDiaryService) private readonly foodDiaryService: FoodDiaryService) {}

  @Post()
  @UseGuards(AuthGuard)
  @ApiBody({ type: CreateDiaryEntryDto })
  @ApiCreatedResponse({ type: DiaryEntryResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async create(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: CreateDiaryEntryDto,
  ): Promise<DiaryEntryResponseDto> {
    return this.foodDiaryService.create(session.user.id, dto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  @ApiBody({ type: UpdateDiaryEntryDto })
  @ApiOkResponse({ type: DiaryEntryResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async update(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
    @Body() dto: UpdateDiaryEntryDto,
  ): Promise<DiaryEntryResponseDto> {
    return this.foodDiaryService.update(session.user.id, id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.NoContent)
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async remove(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<void> {
    await this.foodDiaryService.delete(session.user.id, id);
  }
}
