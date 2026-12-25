import { checkIsApiFile, getRelativeFile } from './api-import.mjs';

export const RULE_ID = 'api-boundaries/no-dto-jsdoc';

const DTO_FILE_SUFFIX = '.dto.ts';
const JSDOC_PREFIX = '*';
const MESSAGE =
  'A JSDoc comment on a DTO never reaches the contract: there is no @nestjs/swagger CLI plugin. Put the text into the description of @ApiProperty.';

export const checkIsAppliedFile = (file) => checkIsApiFile(file) && file.endsWith(DTO_FILE_SUFFIX);

export const checkIsJsdoc = (comment) =>
  comment.type === 'Block' && comment.value.startsWith(JSDOC_PREFIX);

export const noDtoJsdoc = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids a JSDoc comment in a *.dto.ts file of apps/api.' },
    schema: [],
  },
  create(context) {
    if (!checkIsAppliedFile(getRelativeFile(context))) {
      return {};
    }

    return {
      Program() {
        context.sourceCode
          .getAllComments()
          .filter(checkIsJsdoc)
          .forEach((comment) => {
            context.report({ message: MESSAGE, loc: comment.loc });
          });
      },
    };
  },
};
