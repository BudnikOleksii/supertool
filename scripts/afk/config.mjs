import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { AfkError, EXIT_CODE, runCli } from './cli.mjs';

export const REPO_ROOT = join(import.meta.dirname, '..', '..');
export const CONFIG_PATH = join(REPO_ROOT, 'afk.config.json');
export const SCHEMA_PATH = join(import.meta.dirname, 'afk.config.schema.json');

const DEFINITION_REF_PREFIX = '#/definitions/';

const getJsonType = (value) => {
  if (Array.isArray(value)) {
    return 'array';
  }

  if (value === null) {
    return 'null';
  }

  return typeof value;
};

const checkMatchesType = (value, type) => {
  if (type === 'integer') {
    return Number.isInteger(value);
  }

  if (type === 'number') {
    return typeof value === 'number' && Number.isFinite(value);
  }

  return getJsonType(value) === type;
};

const resolveSchema = (schema, rootSchema) => {
  if (schema.$ref === undefined) {
    return schema;
  }

  const definition = rootSchema.definitions?.[schema.$ref.slice(DEFINITION_REF_PREFIX.length)];

  if (!schema.$ref.startsWith(DEFINITION_REF_PREFIX) || definition === undefined) {
    throw new Error(`Unsupported schema reference "${schema.$ref}"`);
  }

  return definition;
};

const validateString = ({ value, schema, pointer }) => {
  const problemList = [];

  if (schema.minLength !== undefined && value.length < schema.minLength) {
    problemList.push(`${pointer}: must be at least ${schema.minLength} characters long`);
  }

  if (schema.maxLength !== undefined && value.length > schema.maxLength) {
    problemList.push(`${pointer}: must be at most ${schema.maxLength} characters long`);
  }

  if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) {
    problemList.push(`${pointer}: must match ${schema.pattern}`);
  }

  return problemList;
};

const validateNumber = ({ value, schema, pointer }) => {
  if (schema.minimum !== undefined && value < schema.minimum) {
    return [`${pointer}: must be at least ${schema.minimum}`];
  }

  return [];
};

const validateArray = ({ value, schema, pointer, rootSchema }) => {
  const problemList = [];

  if (schema.minItems !== undefined && value.length < schema.minItems) {
    problemList.push(`${pointer}: must have at least ${schema.minItems} item(s)`);
  }

  if (schema.uniqueItems === true && new Set(value).size !== value.length) {
    problemList.push(`${pointer}: items must be unique`);
  }

  if (schema.items !== undefined) {
    value.forEach((item, index) => {
      problemList.push(
        ...validateNode({
          value: item,
          schema: schema.items,
          pointer: `${pointer}/${index}`,
          rootSchema,
        }),
      );
    });
  }

  return problemList;
};

const validateProperty = ({ key, value, schema, pointer, rootSchema }) => {
  const { properties: propertyMap = {}, additionalProperties } = schema;

  if (Object.hasOwn(propertyMap, key)) {
    return validateNode({ value, schema: propertyMap[key], pointer, rootSchema });
  }

  if (additionalProperties === false) {
    return [`${pointer}: is not an allowed property`];
  }

  return typeof additionalProperties === 'object'
    ? validateNode({ value, schema: additionalProperties, pointer, rootSchema })
    : [];
};

const validateObject = ({ value, schema, pointer, rootSchema }) => [
  ...(schema.required ?? [])
    .filter((requiredKey) => !Object.hasOwn(value, requiredKey))
    .map((requiredKey) => `${pointer}/${requiredKey}: is required`),
  ...Object.entries(value).flatMap(([key, child]) =>
    validateProperty({ key, value: child, schema, pointer: `${pointer}/${key}`, rootSchema }),
  ),
];

const VALIDATOR_BY_TYPE = {
  string: validateString,
  number: validateNumber,
  integer: validateNumber,
  array: validateArray,
  object: validateObject,
};

const validateNode = ({ value, schema, pointer, rootSchema }) => {
  const resolvedSchema = resolveSchema(schema, rootSchema);
  const displayPointer = pointer === '' ? '/' : pointer;

  if (resolvedSchema.type !== undefined && !checkMatchesType(value, resolvedSchema.type)) {
    return [`${displayPointer}: must be of type ${resolvedSchema.type}`];
  }

  if (resolvedSchema.enum !== undefined && !resolvedSchema.enum.includes(value)) {
    return [`${displayPointer}: must be one of ${resolvedSchema.enum.join(', ')}`];
  }

  const validate = VALIDATOR_BY_TYPE[resolvedSchema.type];

  if (validate === undefined) {
    return [];
  }

  return validate({ value, schema: resolvedSchema, pointer, rootSchema });
};

export const validateAgainstSchema = (value, schema) =>
  validateNode({ value, schema, pointer: '', rootSchema: schema });

const listLabelKeyProblems = ({ labels, labelDetails }) => [
  ...Object.keys(labels)
    .filter((labelKey) => !Object.hasOwn(labelDetails, labelKey))
    .map((labelKey) => `/labelDetails/${labelKey}: is required for label "${labelKey}"`),
  ...Object.keys(labelDetails)
    .filter((detailKey) => !Object.hasOwn(labels, detailKey))
    .map((detailKey) => `/labelDetails/${detailKey}: has no matching key in /labels`),
];

export const checkConfigSemantics = (config) => {
  const problemList = listLabelKeyProblems(config);
  const lowerCaseNameList = Object.values(config.labels).map((name) => name.toLowerCase());

  if (new Set(lowerCaseNameList).size !== lowerCaseNameList.length) {
    problemList.push('/labels: label names must be unique, ignoring case');
  }

  if (config.claim.heartbeatMinutes >= config.claim.ttlMinutes) {
    problemList.push('/claim/heartbeatMinutes: must be lower than /claim/ttlMinutes');
  }

  return problemList;
};

export const validateConfig = (config, schema) => {
  const schemaProblemList = validateAgainstSchema(config, schema);

  if (schemaProblemList.length > EMPTY_LENGTH) {
    return schemaProblemList;
  }

  return checkConfigSemantics(config);
};

const readJsonFile = (filePath) => {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new AfkError({
      code: 'invalid-config',
      message: `Cannot read ${filePath}: ${error.message}`,
      exitCode: EXIT_CODE.USAGE,
    });
  }
};

export const loadConfig = ({ configPath = CONFIG_PATH, schemaPath = SCHEMA_PATH } = {}) => {
  const config = readJsonFile(configPath);
  const problemList = validateConfig(config, readJsonFile(schemaPath));

  if (problemList.length > EMPTY_LENGTH) {
    throw new AfkError({
      code: 'invalid-config',
      message: `${configPath} does not match its schema: ${problemList.join('; ')}`,
      exitCode: EXIT_CODE.USAGE,
      details: problemList,
    });
  }

  return config;
};

const main = async () => {
  const config = loadConfig();

  return {
    output: {
      ok: true,
      configPath: CONFIG_PATH,
      humanList: config.humans,
      roleList: Object.keys(config.roles),
      labelKeyList: Object.keys(config.labels),
    },
  };
};

if (import.meta.main) {
  await runCli(main);
}
