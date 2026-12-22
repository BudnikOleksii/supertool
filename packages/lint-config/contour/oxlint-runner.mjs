import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { execPath } from 'node:process';

import { parseDisableDirective } from '../rules/contour/disable-directive.mjs';
import { RULE_ID as DISABLE_RULE_ID } from '../rules/contour/no-unsanctioned-disable.mjs';
import { checkIsArchitectureRuleId, getArchitectureRuleNameList } from '../rules/namespaces.mjs';

const OXLINT_MANIFEST = 'oxlint/package.json';
const OXLINT_BIN_NAME = 'oxlint';
const MAX_OUTPUT_BYTES = 268_435_456;
const OUTPUT_PREVIEW_LENGTH = 2000;
const RULE_CODE_PATTERN = /^(?<namespace>[^()]+)\((?<name>[^()]+)\)$/u;
const UNUSED_DIRECTIVE_PATTERN = /^Unused \S+ directive/u;
const COMMENT_OPENING_PATTERN = /^\/[/*]/u;
const COMMENT_CLOSING_PATTERN = /\*\/$/u;

const convertCodeToRuleId = (code) => {
  const match = RULE_CODE_PATTERN.exec(code ?? '');

  if (match === null) {
    return undefined;
  }

  return `${match.groups.namespace}/${match.groups.name}`;
};

const getSpan = (diagnostic) => diagnostic.labels?.at(0)?.span;

const getUnusedRuleNameList = (spanText) => {
  const commentBody = spanText
    .replace(COMMENT_OPENING_PATTERN, '')
    .replace(COMMENT_CLOSING_PATTERN, '');
  const directive = parseDisableDirective(commentBody);

  if (directive === undefined) {
    return getArchitectureRuleNameList(spanText);
  }

  return directive.architectureRuleNameList;
};

const prepareUnusedDirectiveViolationList = ({ diagnostic, readSource }) => {
  const span = getSpan(diagnostic);

  if (span === undefined) {
    return undefined;
  }

  const source = readSource(diagnostic.filename);
  const spanText = source.subarray(span.offset, span.offset + span.length).toString('utf8');

  return getUnusedRuleNameList(spanText).map((ruleName) => ({
    ruleId: DISABLE_RULE_ID,
    file: diagnostic.filename,
    message: `Line ${span.line}: the disable comment for "${ruleName}" suppresses nothing. Remove it together with its allow-list entry.`,
  }));
};

export const normalizeDiagnosticList = ({ diagnosticList, readSource }) => {
  const violationList = [];
  const unexpectedList = [];

  diagnosticList.forEach((diagnostic) => {
    const ruleId = convertCodeToRuleId(diagnostic.code);

    if (ruleId !== undefined && checkIsArchitectureRuleId(ruleId)) {
      violationList.push({ ruleId, file: diagnostic.filename, message: diagnostic.message });

      return;
    }

    const unusedViolationList = UNUSED_DIRECTIVE_PATTERN.test(diagnostic.message)
      ? prepareUnusedDirectiveViolationList({ diagnostic, readSource })
      : undefined;

    if (unusedViolationList === undefined) {
      unexpectedList.push({
        file: diagnostic.filename,
        message: `${diagnostic.code ?? ''} ${diagnostic.message}`.trim(),
      });

      return;
    }

    violationList.push(...unusedViolationList);
  });

  return { violationList, unexpectedList };
};

const getOxlintBinPath = () => {
  const manifestPath = createRequire(import.meta.url).resolve(OXLINT_MANIFEST);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

  return join(dirname(manifestPath), manifest.bin[OXLINT_BIN_NAME]);
};

const parseOxlintOutput = ({ stdout, stderr }) => {
  try {
    return JSON.parse(stdout);
  } catch {
    const preview = `${stdout}\n${stderr}`.trim().slice(0, OUTPUT_PREVIEW_LENGTH);

    throw new Error(`oxlint did not return JSON, so nothing was checked:\n${preview}`);
  }
};

const runOxlint = ({ argumentList, cwd }) =>
  new Promise((resolve, reject) => {
    execFile(
      execPath,
      [getOxlintBinPath(), ...argumentList],
      { cwd, encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES },
      (error, stdout, stderr) => {
        if (typeof error?.code === 'string') {
          reject(error);

          return;
        }

        resolve({ stdout, stderr });
      },
    );
  });

export const runArchitectureLint = async ({
  cwd,
  configPath,
  pathList,
  ignorePatternList = [],
}) => {
  const result = await runOxlint({
    argumentList: [
      '-c',
      configPath,
      '--disable-nested-config',
      '--no-error-on-unmatched-pattern',
      '--report-unused-disable-directives-severity',
      'error',
      '-f',
      'json',
      ...ignorePatternList.flatMap((pattern) => ['--ignore-pattern', pattern]),
      ...pathList,
    ],
    cwd,
  });
  const output = parseOxlintOutput(result);
  const normalized = normalizeDiagnosticList({
    diagnosticList: output.diagnostics,
    readSource: (file) => readFileSync(join(cwd, file)),
  });

  return { ...normalized, fileCount: output.number_of_files };
};
