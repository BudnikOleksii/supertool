import { getContextLocation } from './frontend-location.mjs';
import { prepareModuleSourceVisitor } from './visitor.mjs';

export const getModuleProblem = ({ source, location, moduleRuleList }) => {
  const moduleRule = moduleRuleList.find(({ match }) => match(source));

  if (moduleRule === undefined || moduleRule.allowed(location)) {
    return undefined;
  }

  return `"${source}" is allowed only in ${moduleRule.where}.`;
};

export const prepareModuleAllowListVisitor = ({ context, location, moduleRuleList }) =>
  prepareModuleSourceVisitor(({ source, node }) => {
    const message = getModuleProblem({ source, location, moduleRuleList });

    if (message !== undefined) {
      context.report({ message, node });
    }
  });

export const prepareModuleAllowListRule = ({ description, moduleRuleList }) => ({
  meta: { type: 'problem', docs: { description }, schema: [] },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined) {
      return {};
    }

    return prepareModuleAllowListVisitor({ context, location, moduleRuleList });
  },
});
