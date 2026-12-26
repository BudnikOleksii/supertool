import { globSync } from 'node:fs';
import { join } from 'node:path';

export type DtoClass = new () => object;

const SOURCE_ROOT = join(__dirname, '..', '..', 'src');
const DTO_FILE_PATTERN = '**/*.dto.ts';

const checkIsDtoClass = (value: unknown): value is DtoClass => typeof value === 'function';

export const loadDtoClassList = async (): Promise<DtoClass[]> => {
  const filePathList = globSync(DTO_FILE_PATTERN, { cwd: SOURCE_ROOT });
  const moduleList: object[] = await Promise.all(
    filePathList.map((filePath) => import(join(SOURCE_ROOT, filePath))),
  );

  return moduleList.flatMap((moduleExports) =>
    Object.values(moduleExports).filter(checkIsDtoClass),
  );
};
