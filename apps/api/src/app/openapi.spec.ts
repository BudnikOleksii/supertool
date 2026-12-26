import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';

import { Body, Controller, Get, Module, Param, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { ErrorResponseDto } from '../shared/dtos/error-response.dto';
import { AppModule } from './app.module';
import { configureAppRouting } from './configure-app-routing';
import { buildOpenApiDocument } from './openapi';

type PathItem = OpenAPIObject['paths'][string];
type Operation = NonNullable<PathItem['get']>;

interface Endpoint {
  name: string;
  operation: Operation;
}

const HTTP_METHOD_LIST = [
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
] as const;
const JSON_MEDIA_TYPE = 'application/json';
const ERROR_RESPONSE_SCHEMA = { $ref: getSchemaPath(ErrorResponseDto) };

const getEndpointList = (document: OpenAPIObject): Endpoint[] =>
  Object.entries(document.paths).flatMap(([path, pathItem]) =>
    HTTP_METHOD_LIST.flatMap((method) => {
      const operation = pathItem[method];

      return operation ? [{ name: `${method.toUpperCase()} ${path}`, operation }] : [];
    }),
  );

const checkValidatesInput = ({ operation }: Endpoint): boolean =>
  operation.requestBody !== undefined ||
  (operation.parameters ?? []).some((parameter) => 'in' in parameter && parameter.in === 'query');

const getBadRequestSchema = ({ operation }: Endpoint): unknown => {
  const response = operation.responses[HTTP_STATUS_CODE.BadRequest];

  return response && 'content' in response
    ? response.content?.[JSON_MEDIA_TYPE]?.schema
    : undefined;
};

const checkDocumentsValidationAnswer = (endpoint: Endpoint): boolean => {
  const schema = getBadRequestSchema(endpoint);

  return (
    typeof schema === 'object' &&
    schema !== null &&
    '$ref' in schema &&
    schema.$ref === ERROR_RESPONSE_SCHEMA.$ref
  );
};

const getValidatingEndpointList = (document: OpenAPIObject): Endpoint[] =>
  getEndpointList(document).filter(checkValidatesInput);

const getMissingValidationAnswerList = (document: OpenAPIObject): string[] =>
  getValidatingEndpointList(document)
    .filter((endpoint) => !checkDocumentsValidationAnswer(endpoint))
    .map(({ name }) => name);

const createApp = async (rootModule: new () => object): Promise<INestApplication> => {
  const moduleRef = await Test.createTestingModule({ imports: [rootModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureAppRouting(app);

  return app;
};

class FixtureDto {
  @ApiProperty()
  name!: string;
}

@Controller('fixture')
class FixtureController {
  @Post('body-without-answer')
  createWithoutAnswer(@Body() dto: FixtureDto): FixtureDto {
    return dto;
  }

  @Get('query-without-answer')
  findWithoutAnswer(@Query() query: FixtureDto): FixtureDto {
    return query;
  }

  @Post('body-with-untyped-answer')
  @ApiBadRequestResponse()
  createWithUntypedAnswer(@Body() dto: FixtureDto): FixtureDto {
    return dto;
  }

  @Post('body-with-answer')
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  createWithAnswer(@Body() dto: FixtureDto): FixtureDto {
    return dto;
  }

  @Get('path-parameter/:id')
  findOne(@Param('id') id: string): string {
    return id;
  }
}

@Module({ controllers: [FixtureController] })
class FixtureModule {}

describe('the OpenAPI document of the API', () => {
  let app: INestApplication | undefined = undefined;
  let endpointList: Endpoint[] = [];
  let validatingNameList: string[] = [];
  let missingAnswerList: string[] | undefined = undefined;

  beforeAll(async () => {
    app = await createApp(AppModule);
    const document = buildOpenApiDocument(app);
    endpointList = getEndpointList(document);
    validatingNameList = getValidatingEndpointList(document).map(({ name }) => name);
    missingAnswerList = getMissingValidationAnswerList(document);
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([
    'POST /api/v1/transaction-categories',
    'PATCH /api/v1/transaction-categories/{id}',
    'DELETE /api/v1/transaction-categories/{id}',
    'GET /api/v1/transactions/{id}',
    'DELETE /api/v1/transactions/{id}',
  ])('lists 400 with the error body for %s', (endpointName) => {
    const endpoint = endpointList.find(({ name }) => name === endpointName);

    expect(endpoint && getBadRequestSchema(endpoint)).toEqual(ERROR_RESPONSE_SCHEMA);
  });

  it('lists 400 with the error body for every endpoint that validates a body or a query', () => {
    expect(missingAnswerList).toEqual([]);
  });

  it('counts JSON bodies, uploaded files and queries as validated input', () => {
    expect(validatingNameList).toEqual(
      expect.arrayContaining([
        'POST /api/v1/transactions',
        'POST /api/v1/transactions/import',
        'GET /api/v1/analytics/summary',
      ]),
    );
  });
});

describe('the check for a missing validation answer', () => {
  let app: INestApplication | undefined = undefined;

  beforeAll(async () => {
    app = await createApp(FixtureModule);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('names only the endpoints that validate and have no 400 with the error body', () => {
    const missingAnswerList = app && getMissingValidationAnswerList(buildOpenApiDocument(app));

    expect(new Set(missingAnswerList)).toEqual(
      new Set([
        'GET /api/v1/fixture/query-without-answer',
        'POST /api/v1/fixture/body-with-untyped-answer',
        'POST /api/v1/fixture/body-without-answer',
      ]),
    );
  });
});
