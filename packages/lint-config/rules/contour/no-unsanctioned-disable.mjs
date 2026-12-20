import { relative, sep } from 'node:path';

import { parseDisableDirective } from './disable-directive.mjs';

export const RULE_ID = 'contour/no-unsanctioned-disable';

const FILE_START = { start: { line: 1, column: 0 }, end: { line: 1, column: 0 } };

const OPTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    allowList: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['rule', 'file', 'reason'],
        properties: {
          rule: { type: 'string', minLength: 1 },
          file: { type: 'string', minLength: 1 },
          reason: { type: 'string', minLength: 1 },
        },
      },
    },
  },
};

const getRelativeFile = (context) => relative(context.cwd, context.filename).split(sep).join('/');

export const getDirectiveProblemList = ({ commentText, line, file, allowList }) => {
  const directive = parseDisableDirective(commentText);

  if (directive === undefined) {
    return [];
  }

  if (directive.blanket) {
    return [
      `Line ${line}: "${directive.keyword}" without a rule list switches off every rule, the architecture rules included. Name the rules it is for.`,
    ];
  }

  return directive.architectureRuleNameList
    .filter(
      (ruleName) => !allowList.some((entry) => entry.rule === ruleName && entry.file === file),
    )
    .map(
      (ruleName) =>
        `Line ${line}: "${directive.keyword}" switches off the architecture rule "${ruleName}", and this file has no allow-list entry for it. Fix the code, or add { rule, file, reason } to the allowList of ${RULE_ID}.`,
    );
};

export const noUnsanctionedDisable = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids disable comments that switch off an architecture rule without an allow-list entry, and disable comments without a rule list.',
    },
    schema: [OPTION_SCHEMA],
  },
  create(context) {
    const allowList = context.options.at(0)?.allowList ?? [];

    return {
      Program() {
        const file = getRelativeFile(context);

        context.sourceCode.getAllComments().forEach((comment) => {
          getDirectiveProblemList({
            commentText: comment.value,
            line: comment.loc.start.line,
            file,
            allowList,
          }).forEach((message) => {
            context.report({ message, loc: FILE_START });
          });
        });
      },
    };
  },
};
