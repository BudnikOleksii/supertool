import type { UserSession } from '@thallesp/nestjs-better-auth';

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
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
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dtos/create-dish.dto';
import { DishListResponseDto } from './dtos/dish-list-response.dto';
import { DishResponseDto } from './dtos/dish-response.dto';
// oxlint-disable-next-line typescript/consistent-type-imports -- runtime import: ValidationPipe needs the @Query paramtype metadata, which SWC erases from type-only imports
import { FindDishesQueryDto } from './dtos/find-dishes-query.dto';
import { UpdateDishDto } from './dtos/update-dish.dto';

@ApiTags('dishes')
@Controller('dishes')
export class DishesController {
  constructor(@Inject(DishesService) private readonly dishesService: DishesService) {}

  @Get()
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: DishListResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async findAll(
    @Session() session: UserSession<typeof auth>,
    @Query() query: FindDishesQueryDto,
  ): Promise<DishListResponseDto> {
    return this.dishesService.findAll(session.user.id, query);
  }

  @Post()
  @UseGuards(AuthGuard)
  @ApiBody({ type: CreateDishDto })
  @ApiCreatedResponse({ type: DishResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async create(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: CreateDishDto,
  ): Promise<DishResponseDto> {
    return this.dishesService.create(session.user.id, dto);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: DishResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async findOne(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<DishResponseDto> {
    return this.dishesService.findOne(session.user.id, id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  @ApiBody({ type: UpdateDishDto })
  @ApiOkResponse({ type: DishResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async update(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
    @Body() dto: UpdateDishDto,
  ): Promise<DishResponseDto> {
    return this.dishesService.update(session.user.id, id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.NoContent)
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async remove(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<void> {
    await this.dishesService.delete(session.user.id, id);
  }
}
