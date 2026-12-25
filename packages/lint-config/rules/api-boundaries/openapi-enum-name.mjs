import { API_SOURCE_ROOT, checkIsApiTestFile, getRelativeFile } from './api-import.mjs';

export const RULE_ID = 'api-boundaries/openapi-enum-name';

const ENUM_NAME_KEY = 'enumName';
const ENUM_NAME_MAP = 'OPENAPI_ENUM_NAME';
const MESSAGE = `Take ${ENUM_NAME_KEY} from the ${ENUM_NAME_MAP} map (${API_SOURCE_ROOT}shared/constants/openapi-enum-name.ts): the same concept then has one name in every DTO and one type in the generated client.`;

export const checkIsAppliedFile = (file) =>
  file.startsWith(API_SOURCE_ROOT) && !checkIsApiTestFile(file);

const checkIsEnumNameProperty = (property) =>
  property.type === 'Property' &&
  !property.computed &&
  (property.key.name ?? property.key.value) === ENUM_NAME_KEY;

const checkIsFromMap = (node) =>
  node.type === 'MemberExpression' &&
  node.object.type === 'Identifier' &&
  node.object.name === ENUM_NAME_MAP;

export const getForeignEnumNameList = (objectExpression) =>
  objectExpression.properties.filter(
    (property) => checkIsEnumNameProperty(property) && !checkIsFromMap(property.value),
  );

export const openapiEnumName = {
  meta: {
    type: 'problem',
    docs: {
      description: `Forbids an ${ENUM_NAME_KEY} in apps/api that does not come from ${ENUM_NAME_MAP}.`,
    },
    schema: [],
  },
  create(context) {
    if (!checkIsAppliedFile(getRelativeFile(context))) {
      return {};
    }

    return {
      ObjectExpression(node) {
        getForeignEnumNameList(node).forEach((property) => {
          context.report({ message: MESSAGE, node: property });
        });
      },
    };
  },
};
