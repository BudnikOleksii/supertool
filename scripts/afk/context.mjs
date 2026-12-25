import { env } from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';

import { loadConfig } from './config.mjs';
import { createGh } from './gh.mjs';
import { createGit } from './git.mjs';
import { readEnvNameList } from './redact.mjs';

// Set by the runner for a tick (T-131). Only the queue command reads it, never the runner.
export const PINNED_ITEM_ENV_NAME = 'AFK_ITEM';

export const createContext = ({ dryRun = false } = {}) => {
  const config = loadConfig();

  return {
    config,
    gh: createGh({ dryRun }),
    git: createGit(),
    now: () => new Date(),
    sleep: (milliseconds) => wait(milliseconds),
    redaction: { envNameList: readEnvNameList(config), env },
    pinnedItem: env[PINNED_ITEM_ENV_NAME],
  };
};

export const withDryRunReport = (ctx, output) => {
  if (!ctx.gh.dryRun) {
    return output;
  }

  return { ...output, dryRun: true, plannedCallList: ctx.gh.plannedCallList };
};
