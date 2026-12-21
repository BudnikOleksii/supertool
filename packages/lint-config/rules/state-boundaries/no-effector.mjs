import { prepareImportVisitor } from '../slice-boundaries/import-source.mjs';

export const RULE_ID = 'state-boundaries/no-effector';

const EFFECTOR_PATTERN = /^(?:effector(?:-[^/]+)?|@effector\/[^/]+)(?:\/|$)/u;

export const checkIsEffectorSpecifier = (specifier) => EFFECTOR_PATTERN.test(specifier);

export const noEffector = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids every import of effector and its packages, repo-wide (T-15).' },
    schema: [],
  },
  create(context) {
    return prepareImportVisitor(({ specifier, node }) => {
      if (checkIsEffectorSpecifier(specifier)) {
        context.report({
          message: `"${specifier}" is Effector, which is banned everywhere (T-15). Use React state, URL search params, or a zustand store in features/<slice>/model.`,
          node,
        });
      }
    });
  },
};
