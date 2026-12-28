import { describe, expect, it } from 'vitest';

import { checkIsBareTypedComponent, checkIsComponentName } from './component-fc-type.mjs';
import { getBadDirectoryList } from './directory-case.mjs';
import { checkIsExplanatory } from './no-explanatory-comment.mjs';
import { checkIsMisnamedPascalCaseFile } from './pascal-case-file.mjs';
import { getTestSuffixProblem } from './test-file-suffix.mjs';
import { getLiteralNamespaceNode } from './translations-namespace.mjs';
import { parseWorkspaceFile } from './workspace-file.mjs';

const TYPE_ANNOTATION = { type: 'TSTypeAnnotation' };

const prepareDeclarator = ({
  name = 'Button',
  idAnnotation,
  initType = 'ArrowFunctionExpression',
  typeParameters,
  parameter = { type: 'Identifier', name: 'props', typeAnnotation: TYPE_ANNOTATION },
} = {}) => ({
  id: { type: 'Identifier', name, typeAnnotation: idAnnotation },
  init: { type: initType, typeParameters, params: parameter === null ? [] : [parameter] },
});

const prepareCall = (calleeName, argumentList) => ({
  callee: { type: 'Identifier', name: calleeName },
  arguments: argumentList,
});

const STRING_LITERAL = { type: 'Literal', value: 'navigation' };
const CONSTANT_MEMBER = { type: 'MemberExpression' };

describe('checkIsExplanatory', () => {
  it.each([
    ['Line', ' The server answers in cents.'],
    ['Block', ' The server answers in cents. '],
    ['Line', ' see oxlint-disable'],
    ['Line', '* looks like JSDoc'],
    ['Line', '/ three slashes without a tag'],
  ])('reports the %s comment "%s"', (type, value) => {
    expect(checkIsExplanatory({ type, value })).toBe(true);
  });

  it.each([
    ['Block', '* The number of cents. '],
    ['Line', ' oxlint-disable-next-line no-console -- reason'],
    ['Block', ' eslint-disable no-console '],
    ['Line', ' @ts-expect-error -- the wrong type is the test'],
    ['Line', ' @vitest-environment node'],
    ['Line', '/ <reference types="vite/client" />'],
  ])('keeps the %s comment "%s"', (type, value) => {
    expect(checkIsExplanatory({ type, value })).toBe(false);
  });
});

describe('checkIsComponentName', () => {
  it('accepts PascalCase and rejects camelCase and UPPER_SNAKE_CASE', () => {
    expect(checkIsComponentName('Button')).toBe(true);
    expect(checkIsComponentName('AppShell2')).toBe(true);
    expect(checkIsComponentName('formatLabel')).toBe(false);
    expect(checkIsComponentName('TO_CENTS')).toBe(false);
    expect(checkIsComponentName('ID')).toBe(false);
  });
});

describe('checkIsBareTypedComponent', () => {
  it('reports a component whose props parameter carries the type', () => {
    expect(checkIsBareTypedComponent(prepareDeclarator())).toBe(true);
    expect(checkIsBareTypedComponent(prepareDeclarator({ initType: 'FunctionExpression' }))).toBe(
      true,
    );
  });

  it('reports a typed parameter with a default value', () => {
    const parameter = {
      type: 'AssignmentPattern',
      left: { type: 'ObjectPattern', typeAnnotation: TYPE_ANNOTATION },
    };

    expect(checkIsBareTypedComponent(prepareDeclarator({ parameter }))).toBe(true);
  });

  it('accepts FC typing, generic components, untyped and parameterless functions', () => {
    expect(checkIsBareTypedComponent(prepareDeclarator({ idAnnotation: TYPE_ANNOTATION }))).toBe(
      false,
    );
    expect(checkIsBareTypedComponent(prepareDeclarator({ typeParameters: {} }))).toBe(false);
    expect(
      checkIsBareTypedComponent(
        prepareDeclarator({ parameter: { type: 'Identifier', name: 'props' } }),
      ),
    ).toBe(false);
    expect(checkIsBareTypedComponent(prepareDeclarator({ parameter: null }))).toBe(false);
  });

  it('ignores camelCase names and values that are not functions', () => {
    expect(checkIsBareTypedComponent(prepareDeclarator({ name: 'formatLabel' }))).toBe(false);
    expect(checkIsBareTypedComponent(prepareDeclarator({ initType: 'CallExpression' }))).toBe(
      false,
    );
  });
});

describe('checkIsBareTypedComponent with memo and forwardRef', () => {
  const prepareWrapped = ({ callee, inner = prepareDeclarator().init, typeArguments = null }) => ({
    id: { type: 'Identifier', name: 'Button' },
    init: { type: 'CallExpression', callee, typeArguments, arguments: [inner] },
  });
  const prepareCallee = (name) => ({ type: 'Identifier', name });
  const prepareMemberCallee = (name, objectName = 'React') => ({
    type: 'MemberExpression',
    computed: false,
    object: { type: 'Identifier', name: objectName },
    property: { type: 'Identifier', name },
  });

  it.each([
    ['memo', prepareCallee('memo')],
    ['forwardRef', prepareCallee('forwardRef')],
    ['React.memo', prepareMemberCallee('memo')],
    ['React.forwardRef', prepareMemberCallee('forwardRef')],
  ])('reports a typed props parameter inside %s', (_name, callee) => {
    expect(checkIsBareTypedComponent(prepareWrapped({ callee }))).toBe(true);
  });

  it('looks through memo around forwardRef', () => {
    const inner = prepareWrapped({ callee: prepareCallee('forwardRef') }).init;

    expect(
      checkIsBareTypedComponent(prepareWrapped({ callee: prepareCallee('memo'), inner })),
    ).toBe(true);
  });

  it('accepts a call that is typed by its type arguments or gets an untyped component', () => {
    const callee = prepareCallee('memo');

    expect(checkIsBareTypedComponent(prepareWrapped({ callee, typeArguments: {} }))).toBe(false);
    expect(
      checkIsBareTypedComponent(
        prepareWrapped({ callee, inner: { type: 'Identifier', name: 'ButtonBase' } }),
      ),
    ).toBe(false);
    expect(
      checkIsBareTypedComponent({
        id: { type: 'Identifier', name: 'Button' },
        init: { type: 'CallExpression', callee, arguments: [] },
      }),
    ).toBe(false);
  });

  it.each([
    ['another function', prepareCallee('prepareScreen')],
    ['a method of another object', prepareMemberCallee('memo', 'cache')],
  ])('ignores %s', (_name, callee) => {
    expect(checkIsBareTypedComponent(prepareWrapped({ callee }))).toBe(false);
  });
});

describe('getLiteralNamespaceNode', () => {
  it('returns a string or a constant template literal passed as the namespace', () => {
    const template = { type: 'TemplateLiteral', expressions: [] };

    expect(getLiteralNamespaceNode(prepareCall('useTranslations', [STRING_LITERAL]))).toBe(
      STRING_LITERAL,
    );
    expect(getLiteralNamespaceNode(prepareCall('getTranslations', [template]))).toBe(template);
  });

  it('reads the namespace property of the object form', () => {
    const objectArgument = {
      type: 'ObjectExpression',
      properties: [
        {
          type: 'Property',
          computed: false,
          key: { type: 'Identifier', name: 'namespace' },
          value: STRING_LITERAL,
        },
      ],
    };

    expect(getLiteralNamespaceNode(prepareCall('getTranslations', [objectArgument]))).toBe(
      STRING_LITERAL,
    );
  });

  it('accepts a constant, a template with an expression, no argument and other callees', () => {
    const template = { type: 'TemplateLiteral', expressions: [CONSTANT_MEMBER] };

    expect(getLiteralNamespaceNode(prepareCall('useTranslations', [CONSTANT_MEMBER]))).toBe(
      undefined,
    );
    expect(getLiteralNamespaceNode(prepareCall('useTranslations', [template]))).toBe(undefined);
    expect(getLiteralNamespaceNode(prepareCall('useTranslations', []))).toBe(undefined);
    expect(getLiteralNamespaceNode(prepareCall('translate', [STRING_LITERAL]))).toBe(undefined);
  });
});

describe('parseWorkspaceFile', () => {
  it('splits a file of apps/ or packages/ into package, directories and name', () => {
    expect(parseWorkspaceFile('packages/ui/src/components/button/Button.tsx')).toEqual({
      packagePath: 'packages/ui',
      directoryList: ['src', 'components', 'button'],
      fileName: 'Button.tsx',
    });
  });

  it('ignores files outside the workspace packages', () => {
    expect(parseWorkspaceFile('scripts/ops/pre-push.mjs')).toBeUndefined();
    expect(parseWorkspaceFile('vitest.config.ts')).toBeUndefined();
  });
});

describe('getBadDirectoryList', () => {
  it('returns every directory that is not kebab-case', () => {
    expect(getBadDirectoryList(['src', 'dateField', 'app_sidebar', 'Menu'])).toEqual([
      'dateField',
      'app_sidebar',
      'Menu',
    ]);
  });

  it('accepts Next.js route segments under src/app and hidden directories', () => {
    expect(
      getBadDirectoryList([
        'src',
        'app',
        '[locale]',
        '(auth)',
        '[...slug]',
        '[[...rest]]',
        '@modal',
      ]),
    ).toEqual([]);
    expect(getBadDirectoryList(['.storybook'])).toEqual([]);
  });

  it('rejects route segments outside src/app', () => {
    expect(getBadDirectoryList(['src', 'components', '[id]'])).toEqual(['[id]']);
  });
});

describe('checkIsMisnamedPascalCaseFile', () => {
  it('allows PascalCase only for .tsx files', () => {
    expect(checkIsMisnamedPascalCaseFile('BulkDeleteContext.ts')).toBe(true);
    expect(checkIsMisnamedPascalCaseFile('Button.tsx')).toBe(false);
    expect(checkIsMisnamedPascalCaseFile('Button.test.tsx')).toBe(false);
    expect(checkIsMisnamedPascalCaseFile('Button.stories.tsx')).toBe(false);
    expect(checkIsMisnamedPascalCaseFile('bulk-delete-context.ts')).toBe(false);
  });
});

describe('getTestSuffixProblem', () => {
  it('wants *.spec.* in apps/api', () => {
    expect(
      getTestSuffixProblem({ packagePath: 'apps/api', fileName: 'users.service.test.ts' }),
    ).toContain('*.spec.ts');
    expect(
      getTestSuffixProblem({ packagePath: 'apps/api', fileName: 'users.service.spec.ts' }),
    ).toBeUndefined();
  });

  it('wants *.test.* in the frontend apps and packages', () => {
    expect(
      getTestSuffixProblem({ packagePath: 'packages/shared', fileName: 'a.spec.ts' }),
    ).toContain('*.test.ts(x)');
    expect(
      getTestSuffixProblem({ packagePath: 'apps/money-tracker', fileName: 'Row.test.tsx' }),
    ).toBeUndefined();
  });

  it('leaves the Playwright specs of apps/e2e alone', () => {
    expect(
      getTestSuffixProblem({ packagePath: 'apps/e2e', fileName: 'transactions.spec.ts' }),
    ).toBeUndefined();
  });
});
