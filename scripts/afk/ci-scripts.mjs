import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { REPO_ROOT } from './config.mjs';
import { GhError } from './gh.mjs';

export const ROOT_MANIFEST = 'package.json';
const CI_WORKFLOW_PATH = join(REPO_ROOT, '.github', 'workflows', 'ci.yml');
const PNPM_COMMAND_PATTERN = /\bpnpm (?:run )?(?<name>[a-z][\w:-]*)/gu;

// `pnpm install`, the first step of every CI job, runs these scripts of the root package.
const INSTALL_SCRIPT_LIST = [
  'pnpm:devPreinstall',
  'preinstall',
  'install',
  'postinstall',
  'preprepare',
  'prepare',
  'postprepare',
];

export const readCiWorkflow = () => readFileSync(CI_WORKFLOW_PATH, 'utf8');

// The package manager runs `pre<name>` and `post<name>` around a script on its own.
export const listCiScriptNameList = (workflow) => {
  const commandList = [...workflow.matchAll(PNPM_COMMAND_PATTERN)].map(({ groups }) => groups.name);

  return [
    ...new Set([
      ...commandList.flatMap((name) => [name, `pre${name}`, `post${name}`]),
      ...INSTALL_SCRIPT_LIST,
    ]),
  ];
};

const parseScriptMap = (manifestText) => {
  try {
    return JSON.parse(manifestText).scripts ?? {};
  } catch {
    return null;
  }
};

export const listChangedScriptList = ({ baseText, headText, scriptNameList }) => {
  const baseScriptMap = parseScriptMap(baseText);
  const headScriptMap = parseScriptMap(headText);

  if (baseScriptMap === null || headScriptMap === null) {
    return null;
  }

  return scriptNameList.filter((name) => baseScriptMap[name] !== headScriptMap[name]);
};

const readManifest = async (gh, ref) => {
  try {
    return await gh.getFileText({ path: ROOT_MANIFEST, ref });
  } catch (error) {
    if (error instanceof GhError && error.isNotFound) {
      return null;
    }

    throw error;
  }
};

/*
 * The root package.json is no risky path, because it changes with every root dependency. A pull
 * request is risky when it changes a script that CI runs, or when the file cannot be read (T-58).
 */
export const readCiScriptChange = async ({ gh }, { pull, fileNameList }) => {
  if (!fileNameList.includes(ROOT_MANIFEST)) {
    return { isRisky: false, changedScriptList: [] };
  }

  const baseSha = await gh.getMergeBaseSha({ base: pull.base.ref, head: pull.head.sha });
  const changedScriptList = listChangedScriptList({
    baseText: await readManifest(gh, baseSha),
    headText: await readManifest(gh, pull.head.sha),
    scriptNameList: listCiScriptNameList(readCiWorkflow()),
  });

  return {
    isRisky: changedScriptList === null || changedScriptList.length > EMPTY_LENGTH,
    changedScriptList,
  };
};
