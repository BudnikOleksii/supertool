import { prepareEnvReadVisitor } from '../support/env-read.mjs';
import { API_SOURCE_ROOT, checkIsApiTestFile, getRelativeFile } from './api-import.mjs';

export const RULE_ID = 'api-boundaries/process-env';

const ENV_SCHEMA_FILE = `${API_SOURCE_ROOT}app/env.schema.ts`;
const MESSAGE = `The API reads process.env only in ${ENV_SCHEMA_FILE}. Add the variable to envSchema and take it from the ENV token or parseEnv().`;

export const checkMayReadEnv = (file) =>
  !file.startsWith(API_SOURCE_ROOT) || checkIsApiTestFile(file) || file === ENV_SCHEMA_FILE;

export const apiProcessEnv = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids process.env in the sources of apps/api outside env.schema.ts.' },
    schema: [],
  },
  create(context) {
    if (checkMayReadEnv(getRelativeFile(context))) {
      return {};
    }

    return prepareEnvReadVisitor((node) => {
      context.report({ message: MESSAGE, node });
    });
  },
};
