export const RULE_ID = 'code-conventions/no-explanatory-comment';

const TYPESCRIPT_FILE_PATTERN = /\.tsx?$/;
const TOOL_COMMENT_PATTERN = /^(?:\/\s*<|\s*(?:oxlint-|eslint-|@ts-|@vitest-))/;
const JSDOC_START = '*';
const BLOCK_TYPE = 'Block';

const MESSAGE =
  'Do not explain code with a comment. Give the code a name that says it: extract a function, a constant or a test title.';

export const checkIsExplanatory = ({ type, value }) => {
  const isJsdoc = type === BLOCK_TYPE && value.startsWith(JSDOC_START);

  return !isJsdoc && !TOOL_COMMENT_PATTERN.test(value);
};

export const noExplanatoryComment = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Forbids comments in .ts and .tsx files, except JSDoc blocks and comments for a tool.',
    },
    schema: [],
  },
  create(context) {
    return TYPESCRIPT_FILE_PATTERN.test(context.filename)
      ? {
          Program() {
            context.sourceCode
              .getAllComments()
              .filter(checkIsExplanatory)
              .forEach(({ loc }) => {
                context.report({ message: MESSAGE, loc });
              });
          },
        }
      : {};
  },
};
