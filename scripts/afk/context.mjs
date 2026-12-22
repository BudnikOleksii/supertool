import { env } from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';

import { loadConfig } from './config.mjs';
import { createGh } from './gh.mjs';
import { createGit } from './git.mjs';
import { readEnvNameList } from './redact.mjs';

export const createContext = ({ dryRun = false } = {}) => ({
  config: loadConfig(),
  gh: createGh({ dryRun }),
  git: createGit(),
  now: () => new Date(),
  sleep: (milliseconds) => wait(milliseconds),
  redaction: { envNameList: readEnvNameList(), env },
});

export const withDryRunReport = (ctx, output) => {
  if (!ctx.gh.dryRun) {
    return output;
  }

  return { ...output, dryRun: true, plannedCallList: ctx.gh.plannedCallList };
};
