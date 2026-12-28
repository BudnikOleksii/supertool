import { describe, expect, it } from 'vitest';

import type { PreviewTokenInput } from './build-preview-token';

import { buildPreviewToken } from './build-preview-token';

const CLUSTER = { normalizedKey: 'їжа', rawNameList: ['Їжа', 'їжа'], hasMixedScript: false };

const buildInput = (previewOverrides: Partial<PreviewTokenInput['preview']> = {}) => ({
  userId: 'user-id',
  fileContent: Buffer.from('[1]'),
  preview: {
    totalRows: 3,
    newRows: 2,
    duplicateRows: 1,
    topLevelCategoriesToCreateList: ['Food', 'Home'],
    childCategoriesToCreateList: ['Cafe'],
    nearDuplicateClusterList: [CLUSTER],
    ...previewOverrides,
  },
});

const CHANGED_INPUT_LIST: { label: string; input: PreviewTokenInput }[] = [
  { label: 'user', input: { ...buildInput(), userId: 'other-user-id' } },
  { label: 'content of the file', input: { ...buildInput(), fileContent: Buffer.from('[2]') } },
  { label: 'total', input: buildInput({ totalRows: 4 }) },
  { label: 'number of new rows', input: buildInput({ newRows: 3 }) },
  { label: 'number of duplicates', input: buildInput({ duplicateRows: 2 }) },
  {
    label: 'list of main categories',
    input: buildInput({ topLevelCategoriesToCreateList: ['Food'] }),
  },
  {
    label: 'list of subcategories',
    input: buildInput({ childCategoriesToCreateList: ['Cafe', 'Cafe'] }),
  },
  {
    label: 'place of a name between the two lists',
    input: buildInput({
      topLevelCategoriesToCreateList: ['Food'],
      childCategoriesToCreateList: ['Home', 'Cafe'],
    }),
  },
  { label: 'list of clusters', input: buildInput({ nearDuplicateClusterList: [] }) },
  {
    label: 'key of a cluster',
    input: buildInput({ nearDuplicateClusterList: [{ ...CLUSTER, normalizedKey: 'дім' }] }),
  },
  {
    label: 'names of a cluster',
    input: buildInput({ nearDuplicateClusterList: [{ ...CLUSTER, rawNameList: ['Їжа', 'їЖа'] }] }),
  },
  {
    label: 'script of a cluster',
    input: buildInput({ nearDuplicateClusterList: [{ ...CLUSTER, hasMixedScript: true }] }),
  },
];

describe('buildPreviewToken', () => {
  it('gives the same SHA-256 for equal input', () => {
    const token = buildPreviewToken(buildInput());

    expect(token).toMatch(/^[\da-f]{64}$/u);
    expect(buildPreviewToken(buildInput())).toBe(token);
  });

  it('does not depend on the order of the fields', () => {
    const { preview, ...input } = buildInput();
    const reversedPreview = {
      nearDuplicateClusterList: preview.nearDuplicateClusterList,
      childCategoriesToCreateList: preview.childCategoriesToCreateList,
      topLevelCategoriesToCreateList: preview.topLevelCategoriesToCreateList,
      duplicateRows: preview.duplicateRows,
      newRows: preview.newRows,
      totalRows: preview.totalRows,
    };

    expect(buildPreviewToken({ ...input, preview: reversedPreview })).toBe(
      buildPreviewToken(buildInput()),
    );
  });

  it.each(CHANGED_INPUT_LIST)('gives another token for another $label', ({ input }) => {
    expect(buildPreviewToken(input)).not.toBe(buildPreviewToken(buildInput()));
  });
});
