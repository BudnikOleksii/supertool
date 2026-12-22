import { getContextLocation, SEGMENT, UNIT } from '../support/frontend-location.mjs';
import { getStringValue } from '../support/visitor.mjs';

export const RULE_ID = 'next-boundaries/server-only-marker';

const SERVER_ONLY = 'server-only';
const COMPOSITION_AREA = 'composition';
const SERVER_WORD = 'server';
const NAME_SEPARATOR_PATTERN = /[-.]/u;
const MESSAGE =
  "This file runs on the server only: put import 'server-only' at its top (§6), so that next build fails when a client bundle pulls it in.";

const checkIsServerComposition = (location) => {
  const [, area, entry = ''] = location.innerPath.split('/');

  return (
    location.unit === UNIT.APP_SHELL &&
    location.sourceDirectory === COMPOSITION_AREA &&
    area === COMPOSITION_AREA &&
    entry.split(NAME_SEPARATOR_PATTERN).includes(SERVER_WORD)
  );
};

export const checkNeedsServerOnly = (location) =>
  !location.testFile &&
  !location.declarationFile &&
  ((location.unit === UNIT.LAYER && location.segment === SEGMENT.API) ||
    checkIsServerComposition(location));

const checkIsServerOnlyImport = (statement) =>
  statement.type === 'ImportDeclaration' && getStringValue(statement.source) === SERVER_ONLY;

export const serverOnlyMarker = {
  meta: {
    type: 'problem',
    docs: {
      description: "Requires import 'server-only' in api segments and the server composition root.",
    },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined || !checkNeedsServerOnly(location)) {
      return {};
    }

    return {
      Program(node) {
        if (!node.body.some(checkIsServerOnlyImport)) {
          context.report({ message: MESSAGE, node });
        }
      },
    };
  },
};
