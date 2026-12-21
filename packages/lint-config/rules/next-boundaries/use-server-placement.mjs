import { checkIsAppShellArea, getContextLocation } from '../support/frontend-location.mjs';

export const RULE_ID = 'next-boundaries/use-server-placement';

const USE_SERVER = 'use server';
const MESSAGE =
  "'use server' lives only in packages/app-shell/src/server-actions (T-40). Export an action factory from the slice's api segment and bind it there.";

export const checkMayUseServer = (location) => checkIsAppShellArea(location, 'server-actions');

export const useServerPlacement = {
  meta: {
    type: 'problem',
    docs: { description: "Forbids 'use server' outside app-shell/src/server-actions." },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined || checkMayUseServer(location)) {
      return {};
    }

    return {
      ExpressionStatement(node) {
        if (node.directive === USE_SERVER) {
          context.report({ message: MESSAGE, node });
        }
      },
    };
  },
};
