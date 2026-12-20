import { describe, expect, it } from 'vitest';

import { parseDisableDirective } from './disable-directive.mjs';

describe('parseDisableDirective', () => {
  it.each([
    ' oxlint-disable',
    ' oxlint-disable-next-line',
    ' oxlint-disable-line',
    ' eslint-disable',
    ' eslint-disable-next-line',
    ' eslint-disable-line',
    'oxlint-disable-next-line',
    '\toxlint-disable-next-line',
    ' oxlint-disable-next-line -- a reason',
    ' oxlint-disable-next-line --reason',
    ' oxlint-disable-next-line ,',
    '* oxlint-disable ',
    ' OXLINT-DISABLE',
  ])('reads %j as a disable of every rule', (commentText) => {
    expect(parseDisableDirective(commentText)).toMatchObject({ blanket: true });
  });

  it.each([
    [' oxlint-disable-next-line no-console', []],
    [
      ' oxlint-disable-next-line contour/no-unsanctioned-disable',
      ['contour/no-unsanctioned-disable'],
    ],
    [' eslint-disable adapter-boundaries/console', ['adapter-boundaries/console']],
    [
      ' oxlint-disable-line no-console, state-boundaries/no-effector',
      ['state-boundaries/no-effector'],
    ],
    [
      ' oxlint-disable-line no-console state-boundaries/no-effector',
      ['state-boundaries/no-effector'],
    ],
    [
      ' oxlint-disable-line no-console; state-boundaries/no-effector',
      ['state-boundaries/no-effector'],
    ],
    [
      ' oxlint-disable\n  no-console,\n  api-boundaries/money-string ',
      ['api-boundaries/money-string'],
    ],
    [' oxlint-disable-next-line strict-context/a, strict-context/a', ['strict-context/a']],
    [
      ' oxlint-disable-next-line slice-boundaries/private-access--glued reason',
      ['slice-boundaries/private-access'],
    ],
    [' oxlint-disable-next-line no-console -- next-boundaries/allowed-modules is only named', []],
  ])('finds the architecture rules of %j', (commentText, expected) => {
    expect(parseDisableDirective(commentText)).toMatchObject({
      blanket: false,
      architectureRuleNameList: expected,
    });
  });

  it('keeps the keyword in lower case for the message', () => {
    expect(parseDisableDirective(' ESLint-Disable-Next-Line no-console').keyword).toBe(
      'eslint-disable-next-line',
    );
  });

  it.each([
    ' a plain comment',
    ' never write oxlint-disable without a rule list',
    ' oxlint-enable no-console',
    ' eslint-enable',
    '',
  ])('does not read %j as a disable comment', (commentText) => {
    expect(parseDisableDirective(commentText)).toBeUndefined();
  });
});
