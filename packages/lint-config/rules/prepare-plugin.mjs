import { CHECK_KIND, CHECK_LIST } from './registry.mjs';

export const preparePlugin = (namespace, checkList = CHECK_LIST) => {
  const prefix = `${namespace}/`;

  return {
    meta: { name: namespace },
    rules: Object.fromEntries(
      checkList
        .filter(({ id, kind }) => kind === CHECK_KIND.LINT && id.startsWith(prefix))
        .map(({ id, rule }) => [id.slice(prefix.length), rule]),
    ),
  };
};
