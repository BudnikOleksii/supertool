import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO_ROOT } from './config.mjs';

export const REDACTED = '[REDACTED]';
export const ENV_EXAMPLE_PATH = join(REPO_ROOT, '.env.example');
export const MIN_ENV_VALUE_LENGTH = 6;

const ENV_NAME_PATTERN = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;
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
    pattern: /\b(Bearer)\s+[A-Za-z0-9._~+/=-]{16,}/gi,
    replacement: `$1 ${REDACTED}`,
  },
  {
    name: 'url-credentials',
    pattern: /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/:@]*:[^\s/@]+@/gi,
    replacement: `$1${REDACTED}@`,
  },
];

export const parseEnvNameList = (envExampleText) =>
  envExampleText
    .split('\n')
    .map((line) => ENV_NAME_PATTERN.exec(line)?.[1])
    .filter((name) => name !== undefined);

export const readEnvNameList = (envExamplePath = ENV_EXAMPLE_PATH) =>
  parseEnvNameList(readFileSync(envExamplePath, 'utf8'));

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

    redactionCount += partList.length - 1;
    redactedText = partList.join(REDACTED);
  }

  for (const { pattern, replacement } of SECRET_SHAPE_LIST) {
    redactedText = redactedText.replace(pattern, (...matchArgList) => {
      redactionCount += 1;

      return replacement.replace('$1', matchArgList[1]);
    });
  }

  return { text: redactedText, redactionCount };
};
