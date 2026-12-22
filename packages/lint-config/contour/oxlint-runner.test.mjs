import { Buffer } from 'node:buffer';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { normalizeDiagnosticList, runArchitectureLint } from './oxlint-runner.mjs';
import { ARCHITECTURE_CONFIG_PATH, FIXTURE_ROOT } from './paths.mjs';

const FILE = 'apps/money-tracker/src/proxy.ts';
const DISABLE_RULE_ID = 'contour/no-unsanctioned-disable';

const prepareUnusedDiagnostic = ({ source, spanText }) => {
  const buffer = Buffer.from(source, 'utf8');
  const offset = buffer.indexOf(spanText);

  return {
    diagnostic: {
      message: 'Unused oxlint-disable directive (no problems were reported).',
      code: '',
      severity: 'error',
      filename: FILE,
      labels: [{ span: { offset, length: Buffer.byteLength(spanText), line: 2, column: 1 } }],
    },
    readSource: () => buffer,
  };
};

const normalizeUnused = (input) => {
  const { diagnostic, readSource } = prepareUnusedDiagnostic(input);

  return normalizeDiagnosticList({ diagnosticList: [diagnostic], readSource });
};

describe('normalizeDiagnosticList', () => {
  it('turns a diagnostic of an architecture rule into a violation', () => {
    const actual = normalizeDiagnosticList({
      diagnosticList: [
        { message: 'no', code: 'state-boundaries(no-effector)', severity: 'error', filename: FILE },
      ],
      readSource: () => Buffer.from(''),
    });

    expect(actual).toEqual({
      violationList: [{ ruleId: 'state-boundaries/no-effector', file: FILE, message: 'no' }],
      unexpectedList: [],
    });
  });

  it('counts a warning of an architecture rule as a violation too', () => {
    const actual = normalizeDiagnosticList({
      diagnosticList: [
        {
          message: 'no',
          code: 'contour(no-unsanctioned-disable)',
          severity: 'warning',
          filename: FILE,
        },
      ],
      readSource: () => Buffer.from(''),
    });

    expect(actual.violationList).toHaveLength(1);
  });

  it.each([
    { message: 'Unexpected token', code: '', severity: 'error', filename: FILE },
    { message: 'no debugger', code: 'eslint(no-debugger)', severity: 'error', filename: FILE },
    { message: 'Unused oxlint-disable directive', code: '', severity: 'error', filename: FILE },
  ])('keeps $message as unexpected, so that the run fails closed', (diagnostic) => {
    const actual = normalizeDiagnosticList({
      diagnosticList: [diagnostic],
      readSource: () => Buffer.from(''),
    });

    expect(actual.violationList).toEqual([]);
    expect(actual.unexpectedList).toHaveLength(1);
  });

  it('reports an unused disable comment of an architecture rule against the disable rule', () => {
    const spanText = '// oxlint-disable-next-line adapter-boundaries/console -- reason';
    const actual = normalizeUnused({
      source: `const a = "їжак";\n${spanText}\nconst b = 1;\n`,
      spanText,
    });

    expect(actual.unexpectedList).toEqual([]);
    expect(actual.violationList).toHaveLength(1);
    expect(actual.violationList.at(0)).toMatchObject({ ruleId: DISABLE_RULE_ID, file: FILE });
    expect(actual.violationList.at(0).message).toContain('adapter-boundaries/console');
  });

  it('reports the unused architecture rule of a rule list, where the span is the rule name', () => {
    const spanText = 'state-boundaries/no-effector';
    const actual = normalizeUnused({
      source: `// oxlint-disable-next-line no-console, ${spanText}\nconst b = 1;\n`,
      spanText,
    });

    expect(actual.violationList).toHaveLength(1);
  });

  it('drops unused disable comments of ordinary rules, which this run does not switch on', () => {
    const spanText =
      '// oxlint-disable-next-line no-console -- adapter-boundaries/console is only named';
    const actual = normalizeUnused({ source: `${spanText}\nconst b = 1;\n`, spanText });

    expect(actual).toEqual({ violationList: [], unexpectedList: [] });
  });
});

describe('runArchitectureLint', () => {
  it('returns the violations although oxlint exits with an error', async () => {
    const actual = await runArchitectureLint({
      cwd: join(FIXTURE_ROOT, 'code-conventions', 'no-enum'),
      configPath: ARCHITECTURE_CONFIG_PATH,
      pathList: ['bad/enum-declaration.ts'],
    });

    expect(actual.fileCount).toBe(1);
    expect(actual.violationList.map(({ ruleId }) => ruleId)).toContain('code-conventions/no-enum');
  });

  it('fails when oxlint cannot start', async () => {
    const actual = runArchitectureLint({
      cwd: join(FIXTURE_ROOT, 'no-such-directory'),
      configPath: ARCHITECTURE_CONFIG_PATH,
      pathList: ['.'],
    });

    await expect(actual).rejects.toThrow('ENOENT');
  });

  it('fails when oxlint does not return JSON', async () => {
    const actual = runArchitectureLint({
      cwd: FIXTURE_ROOT,
      configPath: join(FIXTURE_ROOT, 'no-such-config.json'),
      pathList: ['.'],
    });

    await expect(actual).rejects.toThrow('nothing was checked');
  });
});
