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
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { auth } from '../../auth/auth';

import { BulkDeleteResponseDto } from '../../shared/dtos/bulk-delete-response.dto';
import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { NulFreePipe } from '../../shared/pipes/nul-free.pipe';
import { BulkDeleteRecurringTransactionsDto } from './dtos/bulk-delete-recurring-transactions.dto';
import { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';
// oxlint-disable-next-line typescript/consistent-type-imports -- runtime import: ValidationPipe needs the @Query paramtype metadata, which SWC erases from type-only imports
import { FindRecurringTransactionsQueryDto } from './dtos/find-recurring-transactions-query.dto';
import { RecurringTransactionListResponseDto } from './dtos/recurring-transaction-list-response.dto';
import { RecurringTransactionResponseDto } from './dtos/recurring-transaction-response.dto';
import { UpdateRecurringTransactionDto } from './dtos/update-recurring-transaction.dto';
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
    @Query() query: FindRecurringTransactionsQueryDto,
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

  @Post('bulk-delete')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.Ok)
  @ApiBody({ type: BulkDeleteRecurringTransactionsDto })
  @ApiOkResponse({ type: BulkDeleteResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async bulkDelete(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: BulkDeleteRecurringTransactionsDto,
  ): Promise<BulkDeleteResponseDto> {
    return this.recurringTransactionsService.bulkDelete(session.user.id, dto.idList);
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

  @Patch(':id')
  @UseGuards(AuthGuard)
  @ApiBody({ type: UpdateRecurringTransactionDto })
  @ApiOkResponse({ type: RecurringTransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiUnprocessableEntityResponse({ type: ErrorResponseDto })
  async update(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
    @Body() dto: UpdateRecurringTransactionDto,
  ): Promise<RecurringTransactionResponseDto> {
    return this.recurringTransactionsService.update(session.user.id, id, dto);
  }

  @Post(':id/pause')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.Ok)
  @ApiOkResponse({ type: RecurringTransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  async pause(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<RecurringTransactionResponseDto> {
    return this.recurringTransactionsService.pause(session.user.id, id);
  }

  @Post(':id/resume')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.Ok)
  @ApiOkResponse({ type: RecurringTransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  async resume(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<RecurringTransactionResponseDto> {
    return this.recurringTransactionsService.resume(session.user.id, id);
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
    await this.recurringTransactionsService.delete(session.user.id, id);
  }
}
