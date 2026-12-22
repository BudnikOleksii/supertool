export const RULE_ID = 'code-conventions/no-enum';

const MESSAGE =
  'Do not declare a TypeScript enum. Use an object with `as const` and derive its union with ObjectValuesUnion<typeof X> (packages/shared/src/types/object-values-union.ts).';

export const noEnum = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids TypeScript enums, const enums and declared enums included.' },
    schema: [],
  },
  create(context) {
    return {
      TSEnumDeclaration(node) {
        context.report({ message: MESSAGE, node });
      },
    };
  },
};
