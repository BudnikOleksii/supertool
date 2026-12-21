import { posix } from 'node:path';

import { getRelativeFile } from './api-import.mjs';

export const RULE_ID = 'api-boundaries/money-string';

const DTO_FILE_SUFFIX = '.dto.ts';
const MONEY_WORD_LIST = [
  'amount',
  'balance',
  'cost',
  'expense',
  'expenses',
  'income',
  'net',
  'price',
  'spending',
  'spent',
  'subtotal',
  'sum',
  'total',
];
const COUNT_WORD_LIST = ['count', 'created', 'deleted', 'inserted', 'items', 'pages', 'rows'];
const NUMBER_TYPE_NAME_LIST = ['number', 'integer'];
const NUMBER_CONSTRUCTOR = 'Number';
const NUMBER_VALIDATOR_LIST = ['IsNumber', 'IsInt'];
const OPENAPI_DECORATOR_LIST = ['ApiProperty', 'ApiPropertyOptional', 'ApiResponseProperty'];
const WORD_PATTERN = /[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+/gu;

const OPTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    countPropertyList: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['file', 'property', 'reason'],
        properties: {
          file: { type: 'string', minLength: 1 },
          property: { type: 'string', minLength: 1 },
          reason: { type: 'string', minLength: 1 },
        },
      },
    },
  },
};

const getWordList = (name) => (name.match(WORD_PATTERN) ?? []).map((word) => word.toLowerCase());

export const checkIsMoneyName = (name) => {
  const wordList = getWordList(name);

  return (
    wordList.some((word) => MONEY_WORD_LIST.includes(word)) &&
    !wordList.some((word) => COUNT_WORD_LIST.includes(word))
  );
};

export const checkIsNumberType = (typeNode) => {
  switch (typeNode?.type) {
    case 'TSNumberKeyword':
    case 'TSBigIntKeyword':
      return true;
    case 'TSUnionType':
      return typeNode.types.some(checkIsNumberType);
    case 'TSArrayType':
      return checkIsNumberType(typeNode.elementType);
    case 'TSParenthesizedType':
    case 'TSTypeOperator':
      return checkIsNumberType(typeNode.typeAnnotation);
    default:
      return false;
  }
};

const getDecoratorCall = (decorator) =>
  decorator.expression.type === 'CallExpression' ? decorator.expression : undefined;

const getCalleeName = (call) => (call?.callee.type === 'Identifier' ? call.callee.name : undefined);

const getPropertyKeyName = (property) =>
  property.key.type === 'Identifier' ? property.key.name : property.key.value?.toString();

const checkIsNumberTypeValue = (valueNode) =>
  (valueNode?.type === 'Identifier' && valueNode.name === NUMBER_CONSTRUCTOR) ||
  (valueNode?.type === 'Literal' && NUMBER_TYPE_NAME_LIST.includes(valueNode.value));

const checkOpenApiTypeIsNumber = (call) =>
  call.arguments.some(
    (argument) =>
      argument.type === 'ObjectExpression' &&
      argument.properties.some(
        (property) =>
          property.type === 'Property' &&
          getPropertyKeyName(property) === 'type' &&
          checkIsNumberTypeValue(property.value),
      ),
  );

export const getNumberEvidenceList = (property) => {
  const typeEvidenceList = checkIsNumberType(property.typeAnnotation?.typeAnnotation)
    ? ['its TypeScript type is a number']
    : [];
  const decoratorEvidenceList = (property.decorators ?? []).flatMap((decorator) => {
    const call = getDecoratorCall(decorator);
    const name = getCalleeName(call);

    if (NUMBER_VALIDATOR_LIST.includes(name)) {
      return [`it is validated with @${name}()`];
    }

    if (OPENAPI_DECORATOR_LIST.includes(name) && checkOpenApiTypeIsNumber(call)) {
      return [`@${name} declares a number type`];
    }

    return [];
  });

  return [...typeEvidenceList, ...decoratorEvidenceList];
};

const checkIsListedCount = ({ countPropertyList, file, propertyName }) =>
  countPropertyList.some((entry) => entry.file === file && entry.property === propertyName);

export const moneyString = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids a DTO property named like an amount of money to be a number: money is a string end-to-end.',
    },
    schema: [OPTION_SCHEMA],
  },
  create(context) {
    const file = getRelativeFile(context);

    if (!posix.basename(file).endsWith(DTO_FILE_SUFFIX)) {
      return {};
    }

    const countPropertyList = context.options.at(0)?.countPropertyList ?? [];

    return {
      PropertyDefinition(node) {
        const propertyName = getPropertyKeyName(node);

        if (
          propertyName === undefined ||
          !checkIsMoneyName(propertyName) ||
          checkIsListedCount({ countPropertyList, file, propertyName })
        ) {
          return;
        }

        getNumberEvidenceList(node).forEach((evidence) => {
          context.report({
            message: `The DTO property "${propertyName}" looks like money, but ${evidence}. Money is a string end-to-end (numeric(14,2) → string DTO → string in JS). If it is a count, not money, add { file, property, reason } to the countPropertyList of ${RULE_ID}.`,
            node,
          });
        });
      },
    };
  },
};
