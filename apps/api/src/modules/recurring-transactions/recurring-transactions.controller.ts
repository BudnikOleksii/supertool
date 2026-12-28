import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import type { auth } from '../../auth/auth';

import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
// oxlint-disable-next-line typescript/consistent-type-imports -- runtime import: ValidationPipe needs the @Query paramtype metadata, which SWC erases from type-only imports
import { PaginationQueryDto } from '../../shared/dtos/pagination-query.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { NulFreePipe } from '../../shared/pipes/nul-free.pipe';
import { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';
import { RecurringTransactionListResponseDto } from './dtos/recurring-transaction-list-response.dto';
import { RecurringTransactionResponseDto } from './dtos/recurring-transaction-response.dto';
import { RecurringTransactionsService } from './recurring-transactions.service';

@ApiTags('recurring-transactions')
@Controller('recurring-transactions')
export class RecurringTransactionsController {
  constructor(
    @Inject(RecurringTransactionsService)
    private readonly recurringTransactionsService: RecurringTransactionsService,
  ) {}

  @Get()
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: RecurringTransactionListResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async findAll(
    @Session() session: UserSession<typeof auth>,
    @Query() query: PaginationQueryDto,
  ): Promise<RecurringTransactionListResponseDto> {
    return this.recurringTransactionsService.findAll(session.user.id, query);
  }

  @Post()
  @UseGuards(AuthGuard)
  @ApiBody({ type: CreateRecurringTransactionDto })
  @ApiCreatedResponse({ type: RecurringTransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiUnprocessableEntityResponse({ type: ErrorResponseDto })
  async create(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: CreateRecurringTransactionDto,
  ): Promise<RecurringTransactionResponseDto> {
    return this.recurringTransactionsService.create(session.user.id, dto);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: RecurringTransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async findOne(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<RecurringTransactionResponseDto> {
    return this.recurringTransactionsService.findOne(session.user.id, id);
  }
}
