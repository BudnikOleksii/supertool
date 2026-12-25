import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  EMPTY_LENGTH,
  listChangedScriptList,
  listCiScriptNameList,
  ROOT_MANIFEST,
} from '../ops/changed-areas.mjs';
import { REPO_ROOT } from './config.mjs';
import { GhError } from './gh.mjs';

const CI_WORKFLOW_PATH = join(REPO_ROOT, '.github', 'workflows', 'ci.yml');

export const readCiWorkflow = () => readFileSync(CI_WORKFLOW_PATH, 'utf8');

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
