import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AfkError, EXIT_CODE } from './cli.mjs';
import { REPO_ROOT } from './config.mjs';

export const REDACTED = '[REDACTED]';
export const MIN_ENV_VALUE_LENGTH = 6;

const ENV_NAME_PATTERN = /^\s*(?:export\s+)?(?<name>[A-Za-z_][A-Za-z0-9_]*)\s*=/;
const UNSPLIT_PART_COUNT = 1;
const SECRET_ENV_NAME_PATTERN = /SECRET|PASSWORD|TOKEN|KEY/i;

const SECRET_SHAPE_LIST = [
  {
    name: 'private-key-block',
    pattern:
      /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g,
    replacement: REDACTED,
  },
  {
    name: 'github-token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g,
    replacement: REDACTED,
  },
  {
    name: 'provider-key',
    pattern: /\b(?:sk-[A-Za-z0-9_-]{20,}|xox[abeoprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g,
    replacement: REDACTED,
  },
  {
    name: 'jwt',
    pattern: /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
    replacement: REDACTED,
  },
  {
    name: 'bearer-token',
    pattern: /\b(?<prefix>Bearer)\s+[A-Za-z0-9._~+/=-]{16,}/gi,
    replacement: `$<prefix> ${REDACTED}`,
  },
  {
    name: 'url-credentials',
    pattern: /\b(?<prefix>[a-z][a-z0-9+.-]*:\/\/)[^\s/:@]*:[^\s/@]+@/gi,
    replacement: `$<prefix>${REDACTED}@`,
  },
];

export const parseEnvNameList = (envExampleText) =>
  envExampleText
    .split('\n')
    .map((line) => ENV_NAME_PATTERN.exec(line)?.groups.name)
    .filter((name) => name !== undefined);

const readEnvExample = (path, root) => {
  try {
    return readFileSync(join(root, path), 'utf8');
  } catch (error) {
    throw new AfkError({
      code: 'invalid-config',
      message: `project.envExamplePaths names "${path}", which cannot be read: ${error.message}`,
      exitCode: EXIT_CODE.USAGE,
    });
  }
};

/*
 * T-135: an empty list says that the repository has no such file. A missing file stops the script,
 * because without its names a comment could carry a secret value.
 */
export const readEnvNameList = (config, root = REPO_ROOT) =>
  config.project.envExamplePaths.flatMap((path) => parseEnvNameList(readEnvExample(path, root)));

const listEnvValueList = (envNameList, env) =>
  [
    ...new Set(
      envNameList.filter((name) => SECRET_ENV_NAME_PATTERN.test(name)).map((name) => env[name]),
    ),
  ]
    .filter((value) => typeof value === 'string' && value.length >= MIN_ENV_VALUE_LENGTH)
    .toSorted((left, right) => right.length - left.length);

export const redactText = ({ text, envNameList = [], env = {} }) => {
  let redactionCount = 0;
  let redactedText = text;

  for (const envValue of listEnvValueList(envNameList, env)) {
    const partList = redactedText.split(envValue);

    redactionCount += partList.length - UNSPLIT_PART_COUNT;
    redactedText = partList.join(REDACTED);
  }

  for (const { pattern, replacement } of SECRET_SHAPE_LIST) {
    redactionCount += [...redactedText.matchAll(pattern)].length;
    redactedText = redactedText.replace(pattern, replacement);
  }

  return { text: redactedText, redactionCount };
};
