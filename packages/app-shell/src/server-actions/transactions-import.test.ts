import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { executeTransactionImport, previewTransactionImport } from './transactions-import';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const FILE = new File(['[]'], 'transactions.json');
const THE_FILE = expect.objectContaining({ name: 'transactions.json' });

const prepareFormData = (): FormData => {
  const formData = new FormData();

  formData.append('file', FILE);

  return formData;
};

describe('the actions of the import', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('previews the file with the ports of the request', async () => {
    const preview = {
      totalRows: 1,
      newRows: 1,
      duplicateRows: 0,
      topLevelCategoriesToCreateList: [],
      childCategoriesToCreateList: [],
      nearDuplicateClusterList: [],
      previewToken: 'preview-token',
    };
    const importPreview = vi.fn().mockResolvedValue(preview);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { importPreview } } }),
    );

    expect(await previewTransactionImport(prepareFormData())).toEqual({
      status: 'success',
      preview,
    });
    expect(importPreview).toHaveBeenCalledExactlyOnceWith(THE_FILE);
  });

  it('imports the file and its token with the ports of the request', async () => {
    const report = {
      inserted: 1,
      skippedDuplicates: 0,
      topLevelCategoriesCreated: 0,
      childCategoriesCreated: 0,
      nearDuplicateClusterList: [],
    };
    const importExecute = vi.fn().mockResolvedValue(report);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { transactions: { importExecute } } }),
    );

    const formData = prepareFormData();
    formData.append('previewToken', 'preview-token');

    expect(await executeTransactionImport(formData)).toEqual({
      status: 'success',
      report,
    });
    expect(importExecute).toHaveBeenCalledExactlyOnceWith(THE_FILE, 'preview-token');
  });
});
