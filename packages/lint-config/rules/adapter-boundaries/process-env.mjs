import { prepareEnvReadVisitor } from '../support/env-read.mjs';
import { getContextLocation, UNIT } from '../support/frontend-location.mjs';

export const RULE_ID = 'adapter-boundaries/process-env';

const ENV_ADAPTER = 'env';
const MESSAGE =
  'process.env is read only in @supertool/adapter-env and in root-level *.config.ts files (T-48). Take the value from the EnvConfig port.';

export const checkMayReadEnv = (location) =>
  (location.unit === UNIT.ADAPTER && location.name === ENV_ADAPTER) || location.rootConfig;

export const processEnv = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids process.env outside adapter-env and root-level config files.' },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined || checkMayReadEnv(location)) {
      return {};
    }

    return prepareEnvReadVisitor((node) => {
      context.report({ message: MESSAGE, node });
    });
  },
};
