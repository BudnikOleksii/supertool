import { hash } from 'node:crypto';

import type { TransactionImportPreviewResponseDto } from './dtos/transaction-import-preview-response.dto';

export interface PreviewTokenInput {
  userId: string;
  fileContent: Buffer;
  preview: Omit<TransactionImportPreviewResponseDto, 'previewToken'>;
}

export const buildPreviewToken = ({ userId, fileContent, preview }: PreviewTokenInput): string =>
  hash(
    'sha256',
    JSON.stringify([
      userId,
      hash('sha256', fileContent),
      preview.totalRows,
      preview.newRows,
      preview.duplicateRows,
      preview.topLevelCategoriesToCreateList,
      preview.childCategoriesToCreateList,
      preview.nearDuplicateClusterList.map(({ normalizedKey, rawNameList, hasMixedScript }) => [
        normalizedKey,
        rawNameList,
        hasMixedScript,
      ]),
    ]),
  );
