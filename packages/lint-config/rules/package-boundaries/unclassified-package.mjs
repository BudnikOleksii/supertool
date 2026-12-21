import { getPackageType } from './package-map.mjs';
import { listWorkspacePackageList, prepareManifestFile } from './workspace.mjs';

export const RULE_ID = 'package-boundaries/unclassified-package';

export const getUnclassifiedPackageViolationList = (packageList) =>
  packageList
    .filter(({ directory, manifest }) => getPackageType(manifest.name, directory) === undefined)
    .map(({ directory, manifest }) => ({
      file: prepareManifestFile(directory),
      message: `The workspace package ${manifest.name ?? '(no name)'} in ${directory} has no type in the package map (rules/package-boundaries/package-map.mjs; a package in apps/<tool> is a tool app). Give it a type of target-architecture §1, or move its code into a classified package.`,
    }));

export const checkUnclassifiedPackageRepo = ({ repoRoot }) =>
  getUnclassifiedPackageViolationList(listWorkspacePackageList(repoRoot));

export const checkUnclassifiedPackageFixtureCase = ({ path }) =>
  checkUnclassifiedPackageRepo({ repoRoot: path }).map(
    ({ file, message }) => `${file}: ${message}`,
  );
