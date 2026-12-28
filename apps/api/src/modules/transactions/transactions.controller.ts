import type { UserSession } from '@thallesp/nestjs-better-auth';

import {
  BadRequestException,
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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';

import { TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } from '@supertool/config/src/api-limits/transaction-import';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import { EXPORT_TRUNCATED_HEADER } from '@supertool/core/src/primitives/http-header/export-truncated-header';

import type { auth } from '../../auth/auth';

import { BulkDeleteResponseDto } from '../../shared/dtos/bulk-delete-response.dto';
import { ErrorResponseDto } from '../../shared/dtos/error-response.dto';
import { AuthGuard } from '../../shared/guards/auth.guard';
import { NulFreePipe } from '../../shared/pipes/nul-free.pipe';
import { BulkDeleteTransactionsDto } from './dtos/bulk-delete-transactions.dto';
import { CreateTransactionDto } from './dtos/create-transaction.dto';
// oxlint-disable-next-line typescript/consistent-type-imports -- runtime import: ValidationPipe needs the @Query paramtype metadata, which SWC erases from type-only imports
import { ExportTransactionsQueryDto } from './dtos/export-transactions-query.dto';
// oxlint-disable-next-line typescript/consistent-type-imports -- runtime import: ValidationPipe needs the @Query paramtype metadata, which SWC erases from type-only imports
import { FindTransactionsQueryDto } from './dtos/find-transactions-query.dto';
// oxlint-disable-next-line typescript/consistent-type-imports -- runtime import: ValidationPipe needs the @Body paramtype metadata, which SWC erases from type-only imports
import { ImportTransactionsDto } from './dtos/import-transactions.dto';
import { TransactionImportPreviewResponseDto } from './dtos/transaction-import-preview-response.dto';
import { TransactionImportResponseDto } from './dtos/transaction-import-response.dto';
import { TransactionListResponseDto } from './dtos/transaction-list-response.dto';
import { TransactionResponseDto } from './dtos/transaction-response.dto';
import { UpdateTransactionDto } from './dtos/update-transaction.dto';
import { TransactionsImportService } from './transactions-import.service';
import { TransactionsService } from './transactions.service';

interface ExportHttpResponse {
  setHeader: (name: string, value: string) => void;
}

const IMPORT_FILE_PROPERTY = { file: { type: 'string', format: 'binary' } };

const PREVIEW_BODY_SCHEMA = {
  schema: { type: 'object', properties: IMPORT_FILE_PROPERTY, required: ['file'] },
};

const IMPORT_BODY_SCHEMA = {
  schema: {
    type: 'object',
    properties: {
      ...IMPORT_FILE_PROPERTY,
      previewToken: {
        type: 'string',
        description: 'The token of the preview of this file; without it nothing is compared',
      },
    },
    required: ['file'],
  },
};

const requireImportFile = (file: Express.Multer.File | undefined): Express.Multer.File => {
  if (!file) {
    throw new BadRequestException({
      code: ErrorCode.ValidationError,
      message: 'File is required. Upload a .json or .csv file',
    });
  }

  return file;
};

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    @Inject(TransactionsService) private readonly transactionsService: TransactionsService,
    @Inject(TransactionsImportService)
    private readonly transactionsImportService: TransactionsImportService,
  ) {}

  @Get()
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: TransactionListResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  async findAll(
    @Session() session: UserSession<typeof auth>,
    @Query() query: FindTransactionsQueryDto,
  ): Promise<TransactionListResponseDto> {
    return this.transactionsService.findAll(session.user.id, query);
  }

  @Post()
  @UseGuards(AuthGuard)
  @ApiBody({ type: CreateTransactionDto })
  @ApiCreatedResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiUnprocessableEntityResponse({ type: ErrorResponseDto })
  async create(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: CreateTransactionDto,
  ): Promise<TransactionResponseDto> {
    return this.transactionsService.create(session.user.id, dto);
  }

  @Post('import')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMPORT_BODY_SCHEMA)
  @ApiCreatedResponse({ type: TransactionImportResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  @ApiPayloadTooLargeResponse({ type: ErrorResponseDto })
  async import(
    @Session() session: UserSession<typeof auth>,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() { previewToken }: ImportTransactionsDto,
  ): Promise<TransactionImportResponseDto> {
    return this.transactionsImportService.importTransactions(
      session.user.id,
      requireImportFile(file),
      previewToken,
    );
  }

  @Post('import/preview')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.Ok)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(PREVIEW_BODY_SCHEMA)
  @ApiOkResponse({ type: TransactionImportPreviewResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiPayloadTooLargeResponse({ type: ErrorResponseDto })
  async importPreview(
    @Session() session: UserSession<typeof auth>,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<TransactionImportPreviewResponseDto> {
    return this.transactionsImportService.previewImport(session.user.id, requireImportFile(file));
  }

  @Post('bulk-delete')
  @UseGuards(AuthGuard)
  @HttpCode(HTTP_STATUS_CODE.Ok)
  @ApiBody({ type: BulkDeleteTransactionsDto })
  @ApiOkResponse({ type: BulkDeleteResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async bulkDelete(
    @Session() session: UserSession<typeof auth>,
    @Body() dto: BulkDeleteTransactionsDto,
  ): Promise<BulkDeleteResponseDto> {
    return this.transactionsService.bulkDelete(session.user.id, dto.idList);
  }

  @Get('export')
  @UseGuards(AuthGuard)
  @ApiProduces('text/csv', 'application/json')
  @ApiOkResponse({ schema: { type: 'string' } })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  async export(
    @Session() session: UserSession<typeof auth>,
    @Query() query: ExportTransactionsQueryDto,
    @Res({ passthrough: true }) res: ExportHttpResponse,
  ): Promise<string> {
    const result = await this.transactionsService.exportTransactions({
      userId: session.user.id,
      format: query.format,
      filters: query,
    });

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);

    if (result.isTruncated) {
      res.setHeader(EXPORT_TRUNCATED_HEADER, 'true');
    }

    return result.content;
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async findOne(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
  ): Promise<TransactionResponseDto> {
    return this.transactionsService.findOne(session.user.id, id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  @ApiBody({ type: UpdateTransactionDto })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiUnprocessableEntityResponse({ type: ErrorResponseDto })
  async update(
    @Session() session: UserSession<typeof auth>,
    @Param('id', NulFreePipe) id: string,
    @Body() dto: UpdateTransactionDto,
  ): Promise<TransactionResponseDto> {
    return this.transactionsService.update(session.user.id, id, dto);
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
    await this.transactionsService.delete(session.user.id, id);
  }
}
