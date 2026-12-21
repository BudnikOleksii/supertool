import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { PLUGIN_ROOT } from '../contour/paths.mjs';
import { ARCHITECTURE_NAMESPACE_LIST, FIXTURE_NAMESPACE } from './namespaces.mjs';
import { preparePlugin } from './prepare-plugin.mjs';
import { CHECK_KIND, CHECK_LIST, getLintRuleIdList, getRepoCheckList } from './registry.mjs';

const ID_PATTERN = /^[a-z][a-z-]*\/[a-z][a-z-]*$/u;

const getNamespace = (id) => id.split('/').at(0);

describe('CHECK_LIST', () => {
  it('has unique ids of the form <namespace>/<name>', () => {
    const idList = CHECK_LIST.map(({ id }) => id);

    expect(new Set(idList).size).toBe(idList.length);
    idList.forEach((id) => {
      expect(id).toMatch(ID_PATTERN);
    });
  });

  it('uses only the architecture namespaces, and never the one reserved for fixtures', () => {
    CHECK_LIST.forEach(({ id }) => {
      expect(ARCHITECTURE_NAMESPACE_LIST).toContain(getNamespace(id));
      expect(getNamespace(id)).not.toBe(FIXTURE_NAMESPACE);
    });
  });

  it('gives every lint check a rule and every script check a fixture function', () => {
    CHECK_LIST.forEach((check) => {
      if (check.kind === CHECK_KIND.LINT) {
        expect(check.rule.create).toBeTypeOf('function');
      } else {
        expect(check.checkFixtureCase).toBeTypeOf('function');
      }
    });
  });

  it('has a plugin entry file for the namespace of every lint check', () => {
    getLintRuleIdList().forEach((id) => {
      expect(existsSync(join(PLUGIN_ROOT, `${getNamespace(id)}.mjs`))).toBe(true);
    });
  });
});

describe('getRepoCheckList', () => {
  it('returns the script checks that also run over the repo', () => {
    expect(getRepoCheckList().map(({ id }) => id)).toEqual([
      'package-boundaries/unclassified-package',
      'package-boundaries/declared-dependencies',
    ]);
  });
});

describe('preparePlugin', () => {
  it('exposes the lint rules of one namespace under their short names', () => {
    const rule = { create: () => ({}) };
    const actual = preparePlugin('state-boundaries', [
      { id: 'state-boundaries/no-effector', kind: CHECK_KIND.LINT, rule },
      { id: 'contour/no-unsanctioned-disable', kind: CHECK_KIND.LINT, rule },
      { id: 'state-boundaries/a-script', kind: CHECK_KIND.SCRIPT, checkFixtureCase: () => [] },
    ]);

    expect(actual).toEqual({ meta: { name: 'state-boundaries' }, rules: { 'no-effector': rule } });
  });
});
