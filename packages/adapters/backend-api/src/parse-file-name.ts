const FILE_NAME_PATTERN = /filename="?(?<name>[^";\n]+)"?/u;

export const parseFileName = (contentDisposition: string | null): string | undefined =>
  contentDisposition === null
    ? undefined
    : FILE_NAME_PATTERN.exec(contentDisposition)?.groups?.['name']?.trim();
